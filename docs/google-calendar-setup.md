# Connect Google Calendar to Pane

Pane has no server, so it uses your own Google OAuth client to read your calendars. It asks for read-only access (`calendar.readonly`) and keeps the access token only for the browser session.

Pane's extension ID is fixed by the `key` in `public/manifest.json`:

- Extension ID: `nlomlpjjlmfokkihpodlhkeccpljhfkm`
- Redirect URI: `https://nlomlpjjlmfokkihpodlhkeccpljhfkm.chromiumapp.org/`

Settings › Widgets › Connections shows the same redirect URI with a Copy button.

## Steps

1. Open the [Google Cloud console](https://console.cloud.google.com/) and create a project (for example "Pane").
2. In that project, open **APIs & Services › Library**, search for **Google Calendar API** and click **Enable**.
3. Open **APIs & Services › OAuth consent screen** (or **Google Auth Platform**) and set it up:
   1. User type: **External**.
   2. Enter an app name (for example "Pane") and your email as the support and contact address.
   3. Keep the publishing status as **Testing**.
   4. Under **Test users**, add your own Google account.
   5. Under **Scopes**, add `https://www.googleapis.com/auth/calendar.readonly`.
4. Open **APIs & Services › Credentials**, click **Create credentials › OAuth client ID** and choose the application type **Web application**.
5. Under **Authorized redirect URIs**, add exactly `https://nlomlpjjlmfokkihpodlhkeccpljhfkm.chromiumapp.org/` (including the trailing slash). Leave the JavaScript origins empty.
6. Click **Create** and copy the **Client ID** (it ends in `.apps.googleusercontent.com`). You don't need the client secret.
7. In Pane, open **Settings › Widgets › Connections**, paste the Client ID into **Client ID** and click **Connect**.
8. Pick your account and allow read-only access. Google may warn that the app isn't verified; this is expected for an app in Testing, so continue.

## Notes

- Apps in Testing get tokens that Google may expire after 7 days of refresh, so you might need to click **Reconnect** on a Calendar or Today widget now and then.
- To revoke access, use **Disconnect** in Pane, then remove Pane at [myaccount.google.com/permissions](https://myaccount.google.com/permissions).
- The Client ID is stored on this device only, apart from your settings, and isn't included in backups.
