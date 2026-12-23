## Three places a change can live

Git records snapshots of tracked files in a repository. Your editor writes to the **working tree**. `git add` puts the selected content into the **staging area**, also called the index. `git commit` records the staged snapshot in the repository’s **history**. The staging area lets you select which changes will be recorded together.

| Inspect | Command | What it shows |
| --- | --- | --- |
| Current state | `git status --short` | Paths with staged, unstaged, or untracked changes |
| Working tree against the index | `git diff` | Changes that are still unstaged |
| Index against the last commit | `git diff --cached) | Changes staged for the next commit |

## Worked example

Create a new, empty folder called `terminal-git-practice` in your personal practice area and open a shell in it. Use this disposable repository for the remaining Git lessons. For this lab, Git 2.28 or newer supports naming the initial branch with `-b`.

```text
git init -b main
git config --local user.name "Practice Learner"
git config --local user.email "learner@example.invalid"
```

The two configuration values apply to this repository. Create `README.md` in your editor with this line:

```text
Terminal and Git Practice
```

```text
git status --short
git add -- README.md
git diff --cached -- README.md
git commit -m "Add practice README"
git status --short
```

The first status shows `?? README.md` because the file is untracked. After staging, the cached diff shows the line as an addition. Git records it in the first commit. If the folder has no other files, the final status is empty.

## What happens if you edit after staging?

Append `Stage this line.` and stage `README.md`. Then append `Keep this line pending.` before committing. Compare `git diff --cached -- README.md` with `git diff -- README.md`. The cached diff contains the first addition. The unstaged diff contains the second. Stage again if you want both additions in the same commit. For the next lab, commit both or finish with a clean working tree.

`--` tells Git that later arguments are paths. This is especially useful when a filename could be interpreted as an option or a revision. Prefer explicit paths in practice so you can describe exactly which files you selected.

## Revision

- **Recall:** Does editing again update the staged snapshot? Staging records the file’s content at the time Git stages it.
- **Common mistake:** Expecting plain `git diff` to show an untracked file’s contents. Inspect an untracked file in your editor, then use the staged diff after adding it.
- **Habit:** Run `git status --short` and inspect the staged diff before you commit.
