import asyncio
import base64
import binascii
import os
import re
from dataclasses import dataclass
from pathlib import PurePosixPath
from urllib.parse import quote, urlsplit

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, computed_field


class RepoFile(BaseModel):
    path: str
    url: str
    role: str
    size: int

    @computed_field
    @property
    def can_focus(self) -> bool:
        return sampleable(self)


class RepoIssue(BaseModel):
    number: int
    title: str
    url: str
    labels: list[str]


class RepositoryReport(BaseModel):
    name: str
    url: str
    description: str | None
    default_branch: str
    revision: str
    commit: str
    stars: int
    forks: int
    license: str | None
    updated_at: str | None
    archived: bool
    languages: dict[str, int]
    workspaces: list[str]
    file_count: int
    tree_truncated: bool
    reading_order: list[RepoFile]
    files: list[RepoFile]
    readme: RepoFile | None
    readme_excerpt: str | None
    issues: list[RepoIssue]
    notices: list[str]


@dataclass
class RepositorySnapshot:
    metadata: dict
    name: str
    endpoint: str
    revision: str
    commit: str
    url: str
    truncated: bool
    files: dict[str, tuple[RepoFile, str]]


_OWNER = r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})"
_REPO = r"[A-Za-z0-9_.-]{1,100}"
_SHA = re.compile(r"[a-fA-F0-9]{40}")
_MANIFESTS = {
    "package.json", "pyproject.toml", "requirements.txt", "cargo.toml", "go.mod",
    "pom.xml", "build.gradle", "build.gradle.kts", "gemfile", "composer.json",
    "pubspec.yaml", "mix.exs", "cmakelists.txt", "makefile", "deno.json",
}
_ENTRIES = {
    "main.py", "app.py", "manage.py", "main.go", "main.rs", "lib.rs", "main.c",
    "main.cpp", "main.ts", "main.tsx", "main.js", "index.ts", "index.tsx", "index.js",
    "app.ts", "app.tsx", "app.js", "server.ts", "server.js", "application.rb",
}
_IGNORE_DIRS = {
    "node_modules", ".venv", "vendor", "dist", "build", "target", "coverage",
    "__pycache__", ".next", "fixtures", "__snapshots__",
}
_TEXT_EXTENSIONS = {
    ".md", ".rst", ".txt", ".toml", ".yaml", ".yml", ".json", ".xml", ".ini",
    ".py", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".java", ".kt", ".go",
    ".rs", ".c", ".cc", ".cpp", ".h", ".hpp", ".cs", ".rb", ".php", ".swift",
    ".dart", ".ex", ".exs", ".sql", ".sh", ".ps1", ".vue", ".svelte", ".html",
    ".css", ".proto", ".scala", ".clj", ".hs", ".lua", ".zig", ".tf",
}
_STOP_WORDS = {
    "what", "does", "this", "from", "where", "with", "that", "have", "which",
    "about", "show", "explain", "through", "repository", "there", "work", "file",
    "tell", "give", "main", "help", "into", "would", "could", "should",
}
_READING_ROLES = ("Readme", "Manifest", "Entry point", "Build & deploy", "Test", "Documentation")
MAX_FILES = 1500
MAX_SAMPLE_BYTES = 64_000


def parse_repository(value: str) -> tuple[str, str]:
    value = value.strip()
    if "://" in value or value.lower().startswith(("github.com/", "www.github.com/")):
        try:
            parsed = urlsplit(value if "://" in value else f"https://{value}")
        except ValueError:
            raise HTTPException(422, "Enter a GitHub repository URL or owner/repo.") from None
        if parsed.scheme not in {"http", "https"} or parsed.netloc.lower() not in {"github.com", "www.github.com"}:
            raise HTTPException(422, "Enter a public repository on github.com.")
        value = parsed.path.strip("/")
    if value.lower().endswith(".git"):
        value = value[:-4]
    match = re.fullmatch(rf"({_OWNER})/({_REPO})", value)
    if not match or match[2] in {".", ".."}:
        raise HTTPException(422, "Enter a GitHub repository URL or owner/repo. Use the ref field for a branch, tag, or commit.")
    return match[1], match[2]


def github_client() -> httpx.AsyncClient:
    headers = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
    if token := os.getenv("GITHUB_ANALYZER_TOKEN", "").strip():
        headers["Authorization"] = f"Bearer {token}"
    return httpx.AsyncClient(
        base_url="https://api.github.com", headers=headers, timeout=12, follow_redirects=False,
    )


async def github_get(client: httpx.AsyncClient, path: str, **params):
    try:
        response = await client.get(path, params=params or None)
    except httpx.RequestError:
        raise HTTPException(502, "GitHub could not be reached. Try again shortly.") from None
    if response.status_code == 429 or (
        response.status_code == 403
        and (response.headers.get("X-RateLimit-Remaining") == "0" or "Retry-After" in response.headers)
    ):
        raise HTTPException(429, "GitHub's request limit was reached. Try again later.")
    if response.status_code in {301, 302, 307, 308}:
        raise HTTPException(404, "The repository moved. Open it on GitHub and paste its current URL.")
    if response.status_code in {404, 409, 422}:
        raise HTTPException(404, "The public repository or revision was not found, or the repository is empty.")
    if response.status_code != 200:
        raise HTTPException(502, "GitHub could not return repository data. Try again shortly.")
    try:
        return response.json()
    except ValueError:
        raise HTTPException(502, "GitHub returned an unreadable response.") from None


async def optional_github_get(client: httpx.AsyncClient, path: str, **params):
    try:
        return await github_get(client, path, **params)
    except HTTPException:
        return None


def classify_file(path: str) -> str:
    lower = path.lower()
    name = lower.rsplit("/", 1)[-1]
    if name == "readme" or name.startswith("readme."):
        return "Readme"
    if name in _MANIFESTS or name.endswith((".csproj", ".sln")):
        return "Manifest"
    if lower.startswith(".github/workflows/") or name.startswith(("dockerfile", "docker-compose", "compose.")):
        return "Build & deploy"
    if re.search(r"(^|/)(tests?|__tests__|spec)/", lower) or re.search(r"(^test_|_test\.|\.test\.|\.spec\.)", name):
        return "Test"
    if name in _ENTRIES or name.endswith("application.java"):
        return "Entry point"
    if lower.startswith("docs/") or name.startswith(("contributing", "architecture")):
        return "Documentation"
    return "Source" if PurePosixPath(name).suffix in _TEXT_EXTENSIONS else "Other"


def sampleable(file: RepoFile) -> bool:
    parts = file.path.lower().split("/")
    name = parts[-1]
    if any(part in _IGNORE_DIRS for part in parts[:-1]):
        return False
    if name.startswith((".env", "id_rsa", "id_ed25519")) or re.search(r"(^|[._-])(secrets?|credentials?)([._-]|$)", name):
        return False
    if name.endswith((".lock", "-lock.json", ".min.js", ".map")):
        return False
    return 0 < file.size <= MAX_SAMPLE_BYTES and (
        file.role in _READING_ROLES or PurePosixPath(name).suffix in _TEXT_EXTENSIONS
    )


def reading_order(files: list[RepoFile]) -> list[RepoFile]:
    ordered = sorted(files, key=lambda file: (file.path.count("/"), file.path.casefold()))
    guide = []
    for role, count in zip(_READING_ROLES, (2, 4, 4, 3, 3, 2)):
        guide.extend([file for file in ordered if file.role == role and sampleable(file)][:count])
    return guide


async def load_snapshot(client: httpx.AsyncClient, repository: str, ref: str | None) -> RepositorySnapshot:
    owner, name = parse_repository(repository)
    endpoint = f"/repos/{owner}/{name}"
    meta = await github_get(client, endpoint)
    if meta.get("private") or meta.get("visibility", "public") != "public":
        raise HTTPException(404, "Only public GitHub repositories can be analyzed.")
    owner, name = parse_repository(meta["full_name"])
    endpoint = f"/repos/{owner}/{name}"
    revision = (ref or "").strip() or meta["default_branch"]
    commits = await github_get(client, f"{endpoint}/commits", sha=revision, per_page=1)
    if not commits:
        raise HTTPException(404, "The revision is empty or could not be found.")
    commit = commits[0]["sha"]
    tree_sha = commits[0]["commit"]["tree"]["sha"]
    if not _SHA.fullmatch(commit) or not _SHA.fullmatch(tree_sha):
        raise HTTPException(502, "GitHub returned an unreadable commit.")
    tree = await github_get(client, f"{endpoint}/git/trees/{tree_sha}", recursive="1")
    url = f"https://github.com/{owner}/{name}"
    files = {}
    for item in tree.get("tree", []):
        if item.get("type") != "blob" or item.get("mode") not in {"100644", "100755"}:
            continue
        path = item["path"]
        if any(part in _IGNORE_DIRS for part in path.lower().split("/")[:-1]):
            continue
        file = RepoFile(
            path=path, url=f"{url}/blob/{commit}/{quote(path)}",
            role=classify_file(path), size=item.get("size", 0),
        )
        files[path] = (file, item["sha"])
    return RepositorySnapshot(meta, f"{owner}/{name}", endpoint, revision, commit, url, tree.get("truncated", False), files)


def excerpt_text(text: str, limit: int, question: str = "") -> str:
    start = 0
    line_number = 1
    terms = {
        term.casefold()
        for term in re.findall(r"\b[a-zA-Z_][a-zA-Z_0-9]{3,}\b", question)
        if term.casefold() not in _STOP_WORDS
    }
    if len(text) > limit and terms:
        matcher = re.compile(r"\b(?:" + "|".join(map(re.escape, sorted(terms))) + r")\b", re.IGNORECASE)
        lines = text.splitlines(keepends=True)

        def score(line: str) -> int:
            matches = {match.casefold() for match in matcher.findall(line)}
            if not matches:
                return 0
            return len(matches) + 3 * sum(match.startswith("_") or "_" in match for match in matches)

        best_line = max(range(len(lines)), key=lambda index: score(lines[index]))
        if score(lines[best_line]) and sum(map(len, lines[:best_line])) >= limit // 2:
            start_line = max(0, best_line - 5)
            start = sum(map(len, lines[:start_line]))
            line_number = start_line + 1
    before = f"[Excerpt starts at line {line_number}]\n" if start else ""
    after = "\n[Excerpt ends here]" if start + limit < len(text) else ""
    return f"{before}{text[start:start + limit]}{after}"


async def read_excerpt(
    client: httpx.AsyncClient, endpoint: str, sha: str, limit: int, question: str = "",
) -> str | None:
    if not _SHA.fullmatch(sha):
        return None
    blob = await optional_github_get(client, f"{endpoint}/git/blobs/{sha}")
    if not blob or blob.get("encoding") != "base64":
        return None
    try:
        content = base64.b64decode(blob["content"])
        if b"\x00" in content or len(content) > MAX_SAMPLE_BYTES:
            return None
        decoded = content.decode("utf-8-sig")
        if not decoded.strip():
            return None
        return excerpt_text(decoded, limit, question)
    except (KeyError, UnicodeError, ValueError, binascii.Error):
        return None


async def analyze_repository(client: httpx.AsyncClient, repository: str, ref: str | None) -> RepositoryReport:
    snapshot = await load_snapshot(client, repository, ref)
    meta = snapshot.metadata
    files = [file for file, _ in snapshot.files.values()]
    tour = reading_order(files)
    readme = next((file for file in tour if file.role == "Readme"), None)
    pending = [
        optional_github_get(client, f"{snapshot.endpoint}/languages"),
        optional_github_get(client, f"{snapshot.endpoint}/issues", state="open", per_page=30),
    ]
    if readme:
        pending.append(read_excerpt(client, snapshot.endpoint, snapshot.files[readme.path][1], 7500))
    languages, issue_data, *excerpt = await asyncio.gather(*pending)
    issues = [
        RepoIssue(
            number=issue["number"], title=issue["title"],
            url=f"{snapshot.url}/issues/{issue['number']}",
            labels=[label["name"] for label in issue.get("labels", [])],
        )
        for issue in (issue_data or []) if "pull_request" not in issue
    ]
    beginner_labels = {"good first issue", "help wanted", "beginner", "first-timers-only"}
    issues.sort(key=lambda issue: beginner_labels.isdisjoint(label.casefold() for label in issue.labels))
    notices = []
    if snapshot.truncated:
        notices.append("GitHub returned part of the file tree. File counts and the reading guide cover returned files.")
    if len(files) > MAX_FILES:
        notices.append(f"The file browser shows up to {MAX_FILES:,} paths. The AI guide can use other indexed paths.")
    if languages is None:
        notices.append("GitHub did not return language statistics.")
    if issue_data is None:
        notices.append("GitHub did not return open issues.")
    if readme and not any(excerpt):
        notices.append("The README excerpt could not be loaded. Open the file on GitHub.")
    workspaces = sorted({
        str(PurePosixPath(file.path).parent) for file in files if file.role == "Manifest"
    }, key=lambda path: (path.count("/"), path.casefold()))
    return RepositoryReport(
        name=snapshot.name, url=snapshot.url,
        description=meta.get("description"), default_branch=meta["default_branch"],
        revision=snapshot.revision, commit=snapshot.commit, stars=meta.get("stargazers_count", 0),
        forks=meta.get("forks_count", 0), license=(meta.get("license") or {}).get("name"),
        updated_at=meta.get("pushed_at"), archived=meta.get("archived", False),
        languages=languages or {}, workspaces=workspaces[:24], file_count=len(files),
        tree_truncated=snapshot.truncated, reading_order=tour,
        files=sorted(files, key=lambda file: file.path.casefold())[:MAX_FILES],
        readme=readme, readme_excerpt=excerpt[0] if excerpt else None, issues=issues[:8],
        notices=notices,
    )


async def repository_evidence(
    client: httpx.AsyncClient, repository: str, commit: str, question: str, focus_path: str | None,
) -> tuple[list[RepoFile], str]:
    snapshot = await load_snapshot(client, repository, commit)
    index = snapshot.files
    if snapshot.commit != commit:
        raise HTTPException(409, "The repository revision changed. Run the analysis again.")
    candidates = [file for file, _ in index.values() if sampleable(file)]
    guide = {}
    for file in reading_order(candidates):
        guide.setdefault(file.role, file)
    terms = set(re.findall(r"[a-z][a-z0-9]{3,}", question.lower())) - _STOP_WORDS
    ranked = sorted(
        candidates,
        key=lambda file: (-sum(term in file.path.lower() for term in terms), file.path.count("/"), file.path.casefold()),
    )
    matching = [file for file in ranked if any(term in file.path.lower() for term in terms)]
    selected = []
    if focus_path:
        if focus_path not in index or not sampleable(index[focus_path][0]):
            raise HTTPException(422, "Choose an indexed text file up to 64 KB as the focus.")
        selected.append(index[focus_path][0])
    # Reserve space for orientation and for files related to the question.
    for file in [*matching[:3], *guide.values(), *ranked]:
        if file not in selected:
            selected.append(file)
        if len(selected) == 7:
            break
    excerpts = await asyncio.gather(*[
        read_excerpt(client, snapshot.endpoint, index[file.path][1], 4300, question) for file in selected
    ])
    samples = [(file, excerpt) for file, excerpt in zip(selected, excerpts) if excerpt]
    sources = [file for file, _ in samples]
    evidence = "\n\n".join(
        f"[{number}] {file.path}\n{excerpt}"
        for number, (file, excerpt) in enumerate(samples, 1)
    )
    if not sources:
        raise HTTPException(422, "No readable source excerpts were available for this revision.")
    return sources, evidence
