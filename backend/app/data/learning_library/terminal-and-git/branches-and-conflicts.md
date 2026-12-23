## Branches and merging

A **branch** is a name that points to a commit. Committing on a checked-out branch advances that name. Two branches can start from the same commit and then move independently.

If the branch you want to merge descends directly from your current tip, Git can **fast-forward** by moving the current branch name. If both branches have new commits, a merge can combine their histories. Git can usually combine edits to different parts of a file. When both sides replace the same line differently, you may need to choose the final text.

## Worked example

Start in the disposable repo with a clean working tree. Open `README.md` and append `Verification: pending`. Stage and commit the baseline.

```text
git add -- README.md
git commit -m "Set verification baseline"
git switch -c notes/verification
```

On `notes/verification`, replace that one line with `Verification: read the README`, then record it.

```text
git add -- README.md
git commit -m "Document a README check"
git switch main
```

On `main`, replace the original line with `Verification: run git status`. Then run:

```text
git add -- README.md
git commit -m "Document a Git status check"
git merge notes/verification
git status --short
```

Both branches changed the same original line. In this exercise, the merge stops with a content conflict. `git status --short` reports `UU README.md`. Open the file. Git’s typical conflict markers are `<<<<<<<`, `=======`, and `>>>>>>>`. They separate the competing versions.

Choose a final line that preserves both checks, such as `Verification: read the README and run git status`. Replace the whole marked region with that line, remove the markers, and finish:

```text
git add -- README.md
git diff --cached --check
git commit -m "Merge the verification note"
git log --oneline --graph --all
git status --short
```

`git diff --cached --check` catches added conflict markers and whitespace errors. Review the final wording yourself. The graph shows both lines of work joining, and status is empty when the merge is complete.

## Revision

- **Recall:** Which branch receives the merge? The branch checked out when you run `git merge`.
- **Common mistake:** Editing a conflict and switching tasks while Git still reports an unmerged file. Stage the resolution and finish the merge.
- **Habit:** Use `git status` before and after each merge to understand the current state.
