# Workflow Policy

Formal work has two human gates only:

1. `theme`: three independent real-work directions are shown in `topic-proposals.html`.
2. `art-direction`: three complete runnable design packages are shown in `design-proposals.html`.

The automatic interval between the gates is: archive unselected directions, expand the selected direction, verify 6-9 Works and 20-30 Assets, preserve internal material records, research webpage mechanisms, and build three prototypes. Never pause for asset confirmation and never create an assets challenge, receipt, or user-facing approval table.

The current phase is derived from the two-receipt chain. `workflow-state.json` is only a cache. Valid statuses are `awaiting-theme-confirmation`, `preparing-design-package`, `awaiting-art-direction-confirmation`, and `approved-for-layout`.

Changing a confirmed theme invalidates the art-direction record and restarts automatic expansion. Changing a confirmed design package invalidates layout and QA. There is no independent asset or palette amendment gate.

One art-direction receipt stores one `designPackageId`. The package internally fixes the reference webpage, title treatment, type, two-color system, main layout, core interaction, desktop direction, and mobile direction.

Formal mode uses a non-000 issue number. System tests use Issue 000 in isolated temporary directories. All commands require an explicit issue path.
