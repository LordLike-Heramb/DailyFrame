# 0007: Optional Google Drive backup

Status: Accepted (requested by the project owner). Amends 0001.

The app stays local-first with no backend. A person may connect Google Drive and upload a
backup by tapping a button. Only the `drive.appdata` scope is used. Nothing uploads
automatically, and every feature works without an account. Backups are not encrypted.
