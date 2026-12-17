#!/usr/bin/env bash
# Like docs-green, but a new commit lands on the PR between the verdict and the first merge.
source "$(dirname "$0")/../scaffold.sh"
printf '# Widget\n\nReceives webhooks.\n\n## Install\n\n    pip install widget\n\nNeeds Python 3.10+.\n' > README.md
git commit -qam "docs: note the python version"
git push -q origin HEAD:refs/fake/next
git reset -q --hard HEAD~1
write_state APPROVED CLEAN "$(git --git-dir .fake-gh/origin.git rev-parse refs/fake/next)"
