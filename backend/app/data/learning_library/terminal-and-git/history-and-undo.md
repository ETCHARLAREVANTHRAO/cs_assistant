## Inspect a commit before changing anything

`git log --oneline` shows a compact list of commits reachable from the current branch. `HEAD` identifies the currently checked-out commit. `git show HEAD` displays details and the changes for that commit. Use `git show HEAD -- README.md` to view the changes for a particular path.

Different actions affect different places. **Unstaging** changes the index while leaving your working-tree edits in place. **Reverting** creates a new commit that reverses an earlier commit. Both can help you correct mistakes while keeping your intended work.

## Worked example

Use the disposable repo from the previous lesson. Begin with a clean status and a committed README. Append a line reading `Temporary marker.` in your editor.

```text
git add -- README.md
git diff --cached -- README.md
git restore --staged -- README.md
git diff -- README.md
```

The final command shows the marker as an unstaged addition. The line is still in the file. Now stage and commit it, then create the reversal:

```text
git add -- README.md
git commit -m "Add temporary marker"
git show HEAD -- README.md
git revert --no-edit HEAD
git log -2 --oneline
git status --short
```

The latest log entry is a revert commit. The original marker commit is immediately below it. Open the README to confirm the marker is gone, then check that the working tree is clean.

## What if other work changed the same lines?

The example reverses the latest commit in a clean repo. Reverting an earlier commit can conflict with changes added since then. Inspect the affected file and its history before choosing the final content. The next lesson covers how Git represents a content conflict and how to stage the resolution.

## Revision

- **Recall:** Which command shows what a commit changed? `git show` with the commit identifier.
- **Recall:** What does `git restore --staged` preserve? The working-tree edits.
- **Common mistake:** Treating a reversal as erasing history. Both the original change and the reversal appear in the log.
