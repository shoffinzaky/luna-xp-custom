/*
 * XP-style "Turn off computer" and "Log Off" dialogs for Cinnamon.
 *
 * How Cinnamon shows these dialogs: cinnamon-session asks Cinnamon over
 * D-Bus (org.Cinnamon.ShowEndSessionDialog) to call
 * Main.showEndSessionDialog(mode). The dialog then answers through the
 * session's org.cinnamon.SessionManager.EndSessionDialog interface
 * (Suspend, Hibernate, Restart, Shutdown, SwitchUser, Logout, Cancel,
 * IgnoreInhibitors). This module replaces Main.showEndSessionDialog /
 * Main.closeEndSessionDialog with versions that draw an XP-style dialog but
 * send exactly the same session requests, so unsaved-work warnings
 * (inhibitors) and the optional quit delay keep working. Nothing here runs a
 * privileged command.
 *
 * The originals are restored when the last applet instance that enabled
 * the feature is removed, and if building the XP dialog fails, the stock
 * dialog is shown instead.
 *
 * Checked against Cinnamon 6.4.14, 6.6.9 and 6.8.6 (js/ui/endSessionDialog.js,
 * modalDialog.js, main.js, cinnamonDBus.js). GetCapabilities returns 7
 * booleans on 6.4/6.6 and 8 on 6.8; both are handled.
 */

const Main = imports.ui.main;
const ModalDialog = imports.ui.modalDialog;
const Gettext = imports.gettext;

const Clutter = imports.gi.Clutter;
const Gio = imports.gi.Gio;
const GLib = imports.gi.GLib;
const St = imports.gi.St;

const UUID = "luna-xp-menu@custom";

function _(str) {
    let translated = Gettext.dgettext(UUID, str);
    if (translated !== str)
        return translated;
    return Gettext.gettext(str);
}

const BUS_NAME = "org.gnome.SessionManager";
const OBJECT_PATH = "/org/gnome/SessionManager";
const DIALOG_IFACE = "org.cinnamon.SessionManager.EndSessionDialog";

/* Same values as DialogMode in Cinnamon's endSessionDialog.js. */
const DialogMode = Object.freeze({
    REBOOT: 0,
    SHUTDOWN: 1,
    LOGOUT: 2,
});

/* Keys under which state survives an applet reload (module re-import). */
const STATE_KEY = "__lunaXpSessionDialog";

function sessionCall(method, callback) {
    Gio.DBus.session.call(BUS_NAME, OBJECT_PATH, DIALOG_IFACE, method,
                          null, null, Gio.DBusCallFlags.NONE, -1, null,
                          (connection, result) => {
        let reply = null;
        try {
            reply = connection.call_finish(result);
        } catch (e) {
            global.logError(`${UUID}: ${method} failed: ${e.message}`);
            if (callback)
                callback(null, e);
            return;
        }
        if (callback)
            callback(reply, null);
    });
}

/* Normalise the 7- or 8-boolean capability tuple. */
function parseCapabilities(reply) {
    let caps = reply.deep_unpack()[0];
    let n = caps.length;
    return {
        canSwitchUser: !!caps[0],
        canStop: !!caps[1],
        canRestart: !!caps[2],
        canSuspend: n >= 6 ? !!caps[n - 3] : false,
        canHibernate: n >= 6 ? !!caps[n - 2] : false,
        canLogout: n >= 6 ? !!caps[n - 1] : true,
    };
}

function themedIcon(names, size, symbolic) {
    return new St.Icon({
        gicon: Gio.ThemedIcon.new_from_names(names),
        icon_size: size,
        icon_type: symbolic ? St.IconType.SYMBOLIC : St.IconType.FULLCOLOR,
    });
}

/* ------------------------------------------------------------------ */

class XpSessionDialog {
    constructor(mode, logoPath, onClosed) {
        this._mode = mode;
        this._onClosed = onClosed;
        this._closed = false;
        this._actions = [];
        this._defaultAction = null;
        this._progressTimerId = 0;
        this._inhibited = false;

        this._settings = new Gio.Settings({ schema_id: "org.cinnamon.SessionManager" });
        this._currentTime = this._settings.get_int("quit-time-delay");

        /* Composition instead of a GObject subclass, so reloading the applet
         * never tries to register the same GType twice. */
        this._dialog = new ModalDialog.ModalDialog({ styleClass: "luna-xp-session-dialog" });
        this._dialog.connect("destroy", () => this._finish());

        let content = this._dialog.contentLayout;
        content.add_style_class_name("luna-xp-sd-content");

        /* Title band */
        let titleBar = new St.BoxLayout({ style_class: "luna-xp-sd-titlebar" });
        this._title = new St.Label({ style_class: "luna-xp-sd-title", y_align: Clutter.ActorAlign.CENTER });
        titleBar.add(this._title, { expand: true, y_fill: false, y_align: St.Align.MIDDLE });
        if (logoPath && GLib.file_test(logoPath, GLib.FileTest.EXISTS)) {
            titleBar.add(new St.Icon({
                gicon: new Gio.FileIcon({ file: Gio.File.new_for_path(logoPath) }),
                icon_size: 32,
                style_class: "luna-xp-sd-logo",
            }), { y_fill: false, y_align: St.Align.MIDDLE });
        }
        content.add(titleBar, { x_fill: true });

        /* Body with the big round buttons */
        let body = new St.BoxLayout({ style_class: "luna-xp-sd-body", vertical: true });
        this._actionBox = new St.BoxLayout({ style_class: "luna-xp-sd-actions" });
        this._actionBox.connect("key-press-event", (actor, event) => this._onActionKey(event));
        body.add(this._actionBox, { x_fill: false, x_align: St.Align.MIDDLE });

        this._message = new St.Label({ style_class: "luna-xp-sd-message" });
        this._message.clutter_text.line_wrap = true;
        this._message.hide();
        body.add(this._message, { x_fill: true });

        /* Inhibitor list (apps that are busy or have unsaved work) */
        this._inhibitorBox = new St.BoxLayout({ style_class: "luna-xp-sd-inhibitors", vertical: true });
        this._inhibitorBox.add(new St.Label({
            text: _("Some applications are busy or have unsaved work."),
            style_class: "luna-xp-sd-inhibitors-title",
        }), { x_fill: true });
        this._inhibitorList = new St.BoxLayout({ vertical: true, style_class: "luna-xp-sd-inhibitor-list" });
        this._inhibitorBox.add(this._inhibitorList, { x_fill: true });
        this._inhibitorBox.hide();
        body.add(this._inhibitorBox, { x_fill: true });

        content.add(body, { x_fill: true });

        this._addCancel();

        switch (mode) {
            case DialogMode.LOGOUT:
                this._title.set_text(_("Log Off"));
                break;
            case DialogMode.REBOOT:
                this._title.set_text(_("Restart"));
                break;
            default:
                this._title.set_text(_("Turn off computer"));
        }

        this._signalId = Gio.DBus.session.signal_subscribe(
            BUS_NAME, DIALOG_IFACE, "InhibitorsChanged", OBJECT_PATH, null,
            Gio.DBusSignalFlags.NONE,
            (connection, sender, path, iface, signal, params) => this._onInhibitorsChanged(params));

        sessionCall("GetCapabilities", (reply, error) => {
            if (this._closed)
                return;
            if (error) {
                this._showMessage(_("The session manager did not answer. Press Cancel to close this dialog."));
                return;
            }
            this._buildActions(parseCapabilities(reply));
        });
    }

    open() {
        let ok = this._dialog.open();
        if (ok && this._focusTarget)
            this._focusTarget.grab_key_focus();
        return ok;
    }

    close() {
        if (this._closed)
            return;
        /* A dialog that never opened is not destroyed by close(). */
        if (this._dialog.state === ModalDialog.State.CLOSED)
            this._dialog.destroy();
        else
            this._dialog.close();
        this._finish();
    }

    _finish() {
        if (this._closed)
            return;
        this._closed = true;
        this._removeDelayTimer();
        if (this._signalId) {
            Gio.DBus.session.signal_unsubscribe(this._signalId);
            this._signalId = 0;
        }
        if (this._onClosed)
            this._onClosed(this);
    }

    /* ------------------------------------------------------------------ */

    _addCancel() {
        this._dialog.addButton({
            label: _("Cancel"),
            action: () => {
                sessionCall("Cancel");
                this.close();
            },
            key: Clutter.KEY_Escape,
        });
    }

    _addAction(id, label, iconNames, method, closeAfter) {
        let button = new St.Button({
            style_class: `luna-xp-sd-action luna-xp-sd-${id}`,
            reactive: true,
            can_focus: true,
            track_hover: true,
        });
        button.set_accessible_name(label);

        let box = new St.BoxLayout({ vertical: true, style_class: "luna-xp-sd-action-box" });
        let iconBin = new St.Bin({ style_class: "luna-xp-sd-action-icon" });
        iconBin.set_child(themedIcon(iconNames, 28, true));
        box.add(iconBin, { x_fill: false, x_align: St.Align.MIDDLE });
        box.add(new St.Label({ text: label, style_class: "luna-xp-sd-action-label" }),
                { x_fill: false, x_align: St.Align.MIDDLE });
        button.set_child(box);

        let activate = () => {
            if (this._closed)
                return;
            this._removeDelayTimer();
            sessionCall(method);
            /* The session closes the dialog itself for log out, restart and
             * shut down (or reports inhibitors first). Suspend/hibernate do
             * not end the session, so close it here. */
            if (closeAfter)
                this.close();
        };
        button.connect("clicked", activate);
        button.connect("enter-event", () => {
            button.grab_key_focus();
            return Clutter.EVENT_PROPAGATE;
        });

        this._actionBox.add(button, { y_fill: false });
        this._actions.push(button);
        return activate;
    }

    _buildActions(caps) {
        let focus = null;

        switch (this._mode) {
            case DialogMode.LOGOUT:
                if (caps.canSwitchUser)
                    this._addAction("switchuser", _("Switch User"),
                                    ["system-switch-user-symbolic", "system-users-symbolic", "avatar-default-symbolic"],
                                    "SwitchUser", true);
                this._defaultAction = this._addAction("logoff", _("Log Off"),
                                                      ["system-log-out-symbolic", "application-exit-symbolic"],
                                                      "Logout", false);
                focus = this._actions[this._actions.length - 1];
                break;

            case DialogMode.REBOOT:
                if (!caps.canRestart) {
                    this._showMessage(_("Restart is not available."));
                    break;
                }
                this._defaultAction = this._addAction("restart", _("Restart"),
                                                      ["system-reboot-symbolic", "view-refresh-symbolic"],
                                                      "Restart", false);
                focus = this._actions[0];
                break;

            default:
                if (caps.canSuspend)
                    this._addAction("standby", _("Stand By"),
                                    ["system-suspend-symbolic", "weather-clear-night-symbolic", "media-playback-pause-symbolic"],
                                    "Suspend", true);
                if (caps.canHibernate)
                    this._addAction("hibernate", _("Hibernate"),
                                    ["system-hibernate-symbolic", "drive-harddisk-symbolic"],
                                    "Hibernate", true);
                if (caps.canStop) {
                    this._defaultAction = this._addAction("turnoff", _("Turn Off"),
                                                          ["system-shutdown-symbolic"],
                                                          "Shutdown", false);
                    focus = this._actions[this._actions.length - 1];
                }
                if (caps.canRestart)
                    this._addAction("restart", _("Restart"),
                                    ["system-reboot-symbolic", "view-refresh-symbolic"],
                                    "Restart", false);
                if (this._actions.length === 0)
                    this._showMessage(_("Shutting down is not allowed for this user."));
        }

        this._focusTarget = focus || this._actions[0] || null;
        if (this._focusTarget) {
            if (typeof this._dialog.setInitialKeyFocus === "function")
                this._dialog.setInitialKeyFocus(this._focusTarget);
            this._focusTarget.grab_key_focus();
        }

        if (this._settings.get_boolean("quit-delay-toggle") && this._defaultAction)
            this._addDelayTimer();
    }

    _onActionKey(event) {
        let symbol = event.get_key_symbol();
        let delta = 0;
        if (symbol === Clutter.KEY_Left || symbol === Clutter.KEY_KP_Left)
            delta = -1;
        else if (symbol === Clutter.KEY_Right || symbol === Clutter.KEY_KP_Right)
            delta = 1;
        if (delta === 0 || this._actions.length === 0)
            return Clutter.EVENT_PROPAGATE;

        let index = this._actions.indexOf(global.stage.get_key_focus());
        let next = index < 0 ? 0 : (index + delta + this._actions.length) % this._actions.length;
        this._actions[next].grab_key_focus();
        return Clutter.EVENT_STOP;
    }

    _showMessage(text) {
        this._message.set_text(text);
        this._message.show();
    }

    /* ------------------------------------------------------------------ */

    _addDelayTimer() {
        this._updateProgress();
        this._progressTimerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => this._updateProgress());
    }

    _removeDelayTimer() {
        if (this._progressTimerId) {
            GLib.source_remove(this._progressTimerId);
            this._progressTimerId = 0;
        }
    }

    _updateProgress() {
        if (this._currentTime <= 0) {
            this._progressTimerId = 0;
            if (this._defaultAction)
                this._defaultAction();
            return GLib.SOURCE_REMOVE;
        }

        let seconds = this._currentTime;
        let text;
        switch (this._mode) {
            case DialogMode.LOGOUT:
                text = seconds === 1 ? _("You will be logged off in 1 second.")
                                     : _("You will be logged off in %d seconds.").format(seconds);
                break;
            case DialogMode.REBOOT:
                text = seconds === 1 ? _("The computer will restart in 1 second.")
                                     : _("The computer will restart in %d seconds.").format(seconds);
                break;
            default:
                text = seconds === 1 ? _("The computer will turn off in 1 second.")
                                     : _("The computer will turn off in %d seconds.").format(seconds);
        }
        this._showMessage(text);
        this._currentTime--;
        return GLib.SOURCE_CONTINUE;
    }

    _onInhibitorsChanged(params) {
        if (this._closed)
            return;
        let inhibitors = params.deep_unpack()[0];
        if (!inhibitors || inhibitors.length === 0) {
            if (this._inhibited)
                sessionCall("IgnoreInhibitors");
            return;
        }

        this._inhibited = true;
        this._removeDelayTimer();
        this._message.hide();
        this._actionBox.hide();
        this._inhibitorList.destroy_all_children();

        for (let info of inhibitors) {
            let [nameStr, giconStr, reasonStr] = info;
            let row = new St.BoxLayout({ style_class: "luna-xp-sd-inhibitor" });
            let icon;
            try {
                icon = new St.Icon({
                    gicon: Gio.Icon.new_for_string(giconStr === "none" ? "application-x-executable" : giconStr),
                    icon_size: 24,
                    icon_type: St.IconType.FULLCOLOR,
                });
            } catch (e) {
                icon = themedIcon(["application-x-executable"], 24, false);
            }
            row.add(icon, { y_fill: false, y_align: St.Align.MIDDLE });
            let text = new St.BoxLayout({ vertical: true });
            text.add(new St.Label({ text: nameStr === "none" ? _("Unknown") : nameStr,
                                    style_class: "luna-xp-sd-inhibitor-name" }));
            if (reasonStr)
                text.add(new St.Label({ text: reasonStr, style_class: "luna-xp-sd-inhibitor-reason" }));
            row.add(text, { expand: true });
            this._inhibitorList.add(row, { x_fill: true });
        }
        this._inhibitorBox.show();

        this._dialog.clearButtons();
        this._addCancel();
        let button = this._dialog.addButton({
            label: _("Ignore and continue"),
            action: () => sessionCall("IgnoreInhibitors"),
            default: true,
        });
        button.grab_key_focus();
    }
}

/* ------------------------------------------------------------------ */
/* Installing / removing the override                                  */
/* ------------------------------------------------------------------ */

function _state() {
    if (!Main[STATE_KEY])
        Main[STATE_KEY] = { owners: new Set(), original: null, current: null, logoPath: null };
    return Main[STATE_KEY];
}

/*
 * enable(owner, logoPath): start using the XP dialog. Several applet
 * instances may call this; the override stays until the last one disables it.
 */
function enable(owner, logoPath) {
    let state = _state();
    state.owners.add(owner);
    state.logoPath = logoPath;
    if (state.original)
        return true;

    if (typeof Main.showEndSessionDialog !== "function" || typeof Main.closeEndSessionDialog !== "function") {
        global.logWarning(`${UUID}: this Cinnamon has no Main.showEndSessionDialog; keeping the stock dialog`);
        state.owners.delete(owner);
        return false;
    }

    let original = {
        show: Main.showEndSessionDialog,
        close: Main.closeEndSessionDialog,
    };

    let show = function(mode) {
        let st = _state();
        if (st.current) {
            global.logWarning(`${UUID}: end session dialog already open`);
            return;
        }
        try {
            let dialog = new XpSessionDialog(mode, st.logoPath, (d) => {
                if (st.current === d)
                    st.current = null;
            });
            st.current = dialog;
            if (!dialog.open()) {
                st.current = null;
                dialog.close();
                throw new Error("could not open the dialog (another program holds the keyboard?)");
            }
        } catch (e) {
            global.logError(`${UUID}: XP session dialog failed, using the stock dialog: ${e.message}`);
            st.current = null;
            original.show(mode);
        }
    };

    let close = function() {
        let st = _state();
        if (st.current) {
            let dialog = st.current;
            st.current = null;
            dialog.close();
            return;
        }
        original.close();
    };

    try {
        Main.showEndSessionDialog = show;
        Main.closeEndSessionDialog = close;
    } catch (e) {
        global.logError(`${UUID}: cannot replace the end session dialog: ${e.message}`);
    }

    if (Main.showEndSessionDialog !== show || Main.closeEndSessionDialog !== close) {
        /* Assignment did not take effect: put back whatever we changed. */
        try {
            Main.showEndSessionDialog = original.show;
            Main.closeEndSessionDialog = original.close;
        } catch (e) { /* nothing more we can do */ }
        state.owners.delete(owner);
        return false;
    }

    state.original = original;
    return true;
}

function disable(owner) {
    let state = _state();
    state.owners.delete(owner);
    if (state.owners.size > 0 || !state.original)
        return;

    if (state.current) {
        /* Never leave the session waiting for a dialog that is gone. */
        sessionCall("Cancel");
        let dialog = state.current;
        state.current = null;
        dialog.close();
    }

    Main.showEndSessionDialog = state.original.show;
    Main.closeEndSessionDialog = state.original.close;
    state.original = null;
}
