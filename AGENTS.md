# Project instructions

Start with the [product plan](docs/rogplabs-product-plan.md) for project context.

## Optional context kit

From the checkout root, run `python3 .rogp-orca/install-context.py` to install or refresh the context tools. Use `--check` to preview changes. The installer requires Git access to the private template repository and verifies the immutable revision in `.rogp-orca/context-kit.json` and preserves customized local files. To update the producer revision, review the new commit and update the pin ref and full SHA before rerunning the command.

For profile lookup, use the configured `ROGP_PROFILE_HUB` checkout and run `python3 "$ROGP_PROFILE_HUB/resolve_project.py" --project "$PWD"` from the project. Open only the relevant profile records and pin their revision for the deliverable. Use `python3 .rogp-orca/tools/session.py prepare prepare-session` with the task goal and the profile selection when a scoped session preview is needed.
