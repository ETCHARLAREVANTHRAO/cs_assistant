## Brief

You are delivering a short documentation change for the practice repository. Use the original clone as the author and the peer clone as the reviewer. The local bare repository is the shared remote. Begin with both clones on `main` and a clean working tree.

Create a new file named `PROJECT_NOTES.md` that tells a reader how to get started and verify the repository. You can write it in your own words. The file should have a heading, one setup instruction, and one verification instruction.

## Work through the handoff

1. **Orient yourself.** Confirm your working directory and inspect the existing README. Find the verification line using a text-search command.
2. **Make a focused change.** Create a topic branch from the current `main`. Write `PROJECT_NOTES.md` and inspect it in your editor or shell.
3. **Review the snapshot.** Stage only the new file. Inspect the staged diff to confirm the file and wording match your intention. Commit with a message that describes the result.
4. **Integrate and share.** Switch to `main`. Check that your peer has not added new work before integrating. Fast-forward from the topic branch and push the resulting `main` to the practice remote.
5. **Verify independently.** In the peer clone, update `main`, open the new file, and compare the latest commit with the author clone.

## Acceptance checks

| Check | Evidence to show |
| --- | --- |
| You started in the intended repository. | Show `pwd` or `Get-Location` and the current branch from `git status --short --branch`. |
| The commit includes the intended file. | `git show --stat HEAD` lists `PROJECT_NOTES.md`. The staged diff you reviewed contained the document. |
| The peer can read the same version. | The latest commit IDs match in both clones, and the peer can open the new file. |
| You finished cleanly. | `git status --short` prints no staged, unstaged, or untracked entries in either clone. |

## Worked example of the final check

If both clones report the same commit ID with `git rev-parse HEAD`, they have checked out the same commit. The peer can use `git show HEAD -- PROJECT_NOTES.md` to inspect the committed change. A clean status in both clones shows there are no outstanding local changes.

For an extra challenge, ask a peer to propose a different verification instruction on a separate branch. Compare the two branches in the log and explain how you would review the change before integrating it.

## Revision

- **Recall:** Explain the path from working tree to index to local commit to remote commit to peer checkout.
- **Common mistake:** Checking the file only in the author’s editor. Verify the committed content from the peer clone.
- **Habit:** Save the commands or log output that prove each acceptance check so you can reproduce the result later.
