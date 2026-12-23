## Three names to distinguish

A **remote** is a named connection to another Git repository. A **local branch**, such as `main`, is a branch in your clone. A **remote-tracking branch**, such as `origin/main`, records your clone’s last observed view of that remote branch. `origin` is a conventional remote name.

`git push` proposes an update to the remote. `git fetch` downloads updates and refreshes your remote-tracking refs. A local branch and its working tree change when you integrate those updates or switch branches.

## Worked example

Use a local bare repository so everything stays in your practice directory. A **bare repository** stores Git history and refs without a checked-out working tree. From the parent of `terminal-git-practice`, create the remote, then connect the original repo:

```text
git init --bare -b main terminal-git-remote.git
cd terminal-git-practice
git remote add origin ../terminal-git-remote.git
git push -u origin main
git remote -v
```

`-u` records the upstream relationship between local `main` and `origin/main`. From the same parent directory, make another clone:

```text
cd ..
git clone terminal-git-remote.git terminal-git-peer
cd terminal-git-peer
git config --local user.name "Practice Peer"
git config --local user.email "peer@example.invalid"
```

In the peer clone, append `Reviewed in the peer clone.` to `README.md`, then run:

```text
git add -- README.md
git commit -m "Record the peer check"
git push
```

Return to the original clone and inspect the new remote commit before bringing it in:

```text
cd ../terminal-git-practice
git fetch origin
git log --oneline main..origin/main
git merge --ff-only origin/main
git status --short
```

`main..origin/main` lists commits reachable from `origin/main` that are absent from `main`. The comparison shows the peer commit after fetching. Since the original branch has no extra local commits, `--ff-only` advances it to the new tip. Afterward both clones contain the new line.

## When the histories diverge

A `--ff-only` merge stops if a fast-forward is impossible. Fetch and inspect both histories with `git log --oneline --graph --all`. Decide how to integrate the work before trying to push. In a hosted repository, the same flow may involve a pull request with another contributor reviewing the diff, tests, and documentation.

## Revision

- **Recall:** What does `origin/main` describe? Your clone’s observed remote state.
- **Common mistake:** Assuming a freshly fetched commit appears in the files you are editing. Integrate it into the checked-out branch to update the working tree.
- **Habit:** Inspect local and remote history when Git reports that a push or fast-forward cannot proceed.
