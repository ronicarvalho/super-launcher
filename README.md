# Super Launcher

Press **Super**, type a few letters, hit **Enter**. A minimal, keyboard-first
app launcher for GNOME Shell 51.

![Super Launcher](gnome-launcher.png)

Super Launcher replaces the Activities overview on the Super key with a
small, centered search window. It lists your most-used apps as soon as it
opens, narrows them down as you type, and gets out of the way the moment
an app starts. Nothing else needs to be installed.

## Highlights

- **Instant results**: apps are ranked by how often you use them, so the
  one you want is usually already on top before you type anything.
- **Fully keyboard-driven**: launch, navigate and close without touching
  the mouse (the mouse works too).
- **Matches your desktop**: follows the system light/dark style and switches
  on the fly, with an ice-white light theme and a dark gray dark theme.
- **Stays out of the way**: closes on screen lock, respects sticky keys,
  and gives the Super key back to GNOME when disabled.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Super` | Open / close the launcher |
| Type | Search installed apps |
| `↑` / `↓` | Move the selection |
| `Tab` / `Shift+Tab` | Move focus between the search field and the results (wraps around) |
| `Enter` | Launch the selected app |
| `Ctrl+1` … `Ctrl+9` | Launch the 1st … 9th result directly |
| `Esc` | Close |

Typing while a result has focus sends the keystroke back to the search
field. Clicking outside the window also closes it.

## Installation

Requires **GNOME Shell 51**.

```bash
git clone https://github.com/ronicarvalho/super-launcher.git
cd super-launcher
make install
```

Log out and back in (GNOME on Wayland only loads new extensions at login),
then enable it:

```bash
gnome-extensions enable super-launcher@ronicarvalho
```

> Any other extension that takes over the Super key will conflict with
> Super Launcher. Disable it first.

### Without make

```bash
gnome-extensions pack --force --extra-source=LICENSE -o . .
gnome-extensions install --force super-launcher@ronicarvalho.shell-extension.zip
```

### Removing it

```bash
gnome-extensions uninstall super-launcher@ronicarvalho
```

## Settings

Two settings can be changed from the terminal. Changes apply immediately,
even while the launcher is open.

| Key | Default | Values |
| --- | --- | --- |
| `color-scheme` | `system` | `system` follows Settings → Appearance; `light` or `dark` force that style |
| `max-results` | `9` | Number of apps listed, from `1` to `30` |

```bash
SCHEMAS=~/.local/share/gnome-shell/extensions/super-launcher@ronicarvalho/schemas

gsettings --schemadir "$SCHEMAS" set org.gnome.shell.extensions.super-launcher color-scheme dark
gsettings --schemadir "$SCHEMAS" set org.gnome.shell.extensions.super-launcher max-results 12

# Back to the defaults
gsettings --schemadir "$SCHEMAS" reset-recursively org.gnome.shell.extensions.super-launcher
```

## Theming

Every color is defined in [`stylesheet.css`](./stylesheet.css):

- the base rules are the **dark** theme;
- rules prefixed with `.super-launcher-light` are the **light** theme.

With `color-scheme` set to `system`, the extension adds the light class
whenever `org.gnome.desktop.interface color-scheme` is anything other than
`prefer-dark`, and updates it live when the setting changes. Edit the
colors, run `make install` and log in again to see the result.

## Troubleshooting

Watch GNOME Shell's log while opening the launcher:

```bash
journalctl -f -o cat /usr/bin/gnome-shell
```

Check that the extension is enabled and has no errors:

```bash
gnome-extensions info super-launcher@ronicarvalho
```

## License

GPL-3.0. See [LICENSE](./LICENSE). Copyright remains with the original
authors and contributors.
