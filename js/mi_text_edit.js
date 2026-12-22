import { app } from "../../scripts/app.js";

const MODEL_COLOR = "#999"; // text from the model
const OWN_COLOR = "#fff"; // words you typed or changed
const ACCENT = "#e0702d";
const MODES = ["original", "edit"];
const MARGIN = 15;
const BTN_H = 22;

// Marks which words of `edited` are not part of `source` (longest common subsequence).
function ownWords(source, edited) {
    const a = source.split(/(\s+)/).filter(Boolean);
    const b = edited.split(/(\s+)/).filter(Boolean);
    const own = b.map(() => true);
    let start = 0, endA = a.length, endB = b.length;
    while (start < endA && start < endB && a[start] === b[start]) own[start++] = false;
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; own[--endB] = false; }
    const n = endA - start, m = endB - start;
    if (n && m && n * m <= 4e6) {
        const len = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
        for (let i = n - 1; i >= 0; i--)
            for (let j = m - 1; j >= 0; j--)
                len[i][j] = a[start + i] === b[start + j]
                    ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
        for (let i = 0, j = 0; i < n && j < m;) {
            if (a[start + i] === b[start + j]) { own[start + j] = false; i++; j++; }
            else if (len[i + 1][j] >= len[i][j + 1]) i++;
            else j++;
        }
    }
    return b.map((word, i) => ({ word, own: own[i] }));
}

// A textarea has a single text color, so a copy of the text is painted over it
// (clicks go through it) and the textarea's own letters are made transparent.
const COPIED = ["font", "letterSpacing", "wordSpacing", "lineHeight", "textAlign", "textIndent",
    "textTransform", "padding", "tabSize", "whiteSpace", "wordBreak", "overflowWrap"];

function paint(node) {
    const find = (name) => node.widgets?.find((w) => w.name === name);
    const edited = find("edited");
    const area = edited?.element ?? edited?.inputEl;
    if (!area?.parentElement || !area.clientWidth) return;
    let layer = node._miLayer;
    if (!layer) {
        layer = node._miLayer = document.createElement("div");
        layer.style.cssText = "position:absolute;overflow:hidden;pointer-events:none;box-sizing:border-box;margin:0;";
        area.addEventListener("input", () => paint(node));
        area.addEventListener("scroll", () => paint(node));
        // no floating copy of the text when the mouse rests on the box
        const noTooltip = () => { area.title = ""; };
        noTooltip();
        area.addEventListener("mouseover", noTooltip);
        area.addEventListener("mousemove", noTooltip);
    }
    if (layer.parentElement !== area.parentElement) area.after(layer);

    area.readOnly = find("mode")?.value !== "edit";
    const value = area.value, source = String(find("source")?.value ?? "");
    const box = [area.offsetLeft + area.clientLeft, area.offsetTop + area.clientTop, area.clientWidth, area.clientHeight];
    const key = JSON.stringify([value, source, box]);
    if (key !== node._miKey) {
        node._miKey = key;
        const style = getComputedStyle(area);
        for (const prop of COPIED) layer.style[prop] = style[prop];
        Object.assign(layer.style, { left: `${box[0]}px`, top: `${box[1]}px`, width: `${box[2]}px`, height: `${box[3]}px` });
        area.style.color = "transparent";
        area.style.caretColor = OWN_COLOR;
        layer.replaceChildren(...ownWords(source, value).map(({ word, own }) => {
            const span = document.createElement("span");
            span.textContent = word;
            span.style.color = own ? OWN_COLOR : MODEL_COLOR;
            return span;
        }), document.createTextNode("\u200b"));
    }
    layer.scrollTop = area.scrollTop;
}

const FIRST_W = 94; // room for the "FIRST" label and its switch, plus the space before it
const GAP = 10; // space between the two buttons
const SW_W = 34;
const SW_H = 18;

// "original | edit" button, plus the FIRST switch (kept in the hidden `first` widget)
function modeButton(node, name) {
    const first = (n) => n.widgets?.find((w) => w.name === "first");
    return node.addCustomWidget({
        type: "mi_text_mode",
        name,
        value: MODES[0],
        options: {},
        computeSize: (width) => [width, BTN_H + 4],
        computeLayoutSize: () => ({ minHeight: BTN_H + 4, maxHeight: BTN_H + 4, minWidth: 260 }),
        draw(ctx, drawNode, _width, y) {
            const btnW = (drawNode.size[0] - 2 * MARGIN - FIRST_W - GAP) / 2;
            ctx.save();
            ctx.font = "bold 12px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            MODES.forEach((mode, i) => {
                const x = MARGIN + i * (btnW + GAP), on = this.value === mode;
                ctx.fillStyle = on ? ACCENT : "#2a2c2e";
                ctx.strokeStyle = on ? ACCENT : "#555";
                ctx.beginPath();
                ctx.roundRect(x, y + 2, btnW, BTN_H, 5);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = on ? "#fff" : "#999";
                ctx.fillText(mode, x + btnW / 2, y + 2 + BTN_H / 2);
            });

            const on = !!first(drawNode)?.value;
            const x = drawNode.size[0] - MARGIN - SW_W, sy = y + 2 + (BTN_H - SW_H) / 2;
            ctx.textAlign = "right";
            ctx.fillStyle = on ? "#fff" : "#999";
            ctx.fillText("FIRST", x - 6, y + 2 + BTN_H / 2);
            ctx.fillStyle = on ? ACCENT : "#3a3c3e";
            ctx.strokeStyle = on ? ACCENT : "#555";
            ctx.beginPath();
            ctx.roundRect(x, sy, SW_W, SW_H, SW_H / 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = on ? "#fff" : "#bbb";
            ctx.beginPath();
            ctx.arc(x + (on ? SW_W - SW_H / 2 : SW_H / 2), sy + SW_H / 2, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },
        mouse(event, pos, mouseNode) {
            if (event.type !== "pointerdown" && event.type !== "mousedown") return false;
            const split = mouseNode.size[0] - MARGIN - FIRST_W;
            if (pos[0] > split) {
                const w = first(mouseNode);
                if (w) w.value = !w.value;
                if (w && !w.value) this.value = MODES[0]; // FIRST off: back to original
            } else {
                this.value = pos[0] < (MARGIN + split) / 2 ? MODES[0] : MODES[1];
            }
            // back in original your edits are discarded: show the model's text again
            // (with nothing connected there is no other text, so yours stays)
            const connected = mouseNode.inputs?.find((i) => i.name === "text")?.link != null;
            if (this.value === MODES[0] && connected) {
                const find = (n) => mouseNode.widgets?.find((w) => w.name === n);
                const edited = find("edited"), source = find("source");
                if (edited && source) edited.value = source.value;
            }
            mouseNode.setDirtyCanvas(true, true);
            paint(mouseNode);
            return true;
        },
    });
}

app.registerExtension({
    name: "MI_text_edit.Editor",

    getCustomWidgets() {
        return {
            MI_TEXT_MODE: (node, name) => ({ widget: modeButton(node, name) }),
        };
    },

    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData.name !== "MI_text_edit") return;

        const find = (node, name) => node.widgets?.find((w) => w.name === name);

        const onNodeCreated = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            onNodeCreated?.apply(this, arguments);
            // internal state: saved with the workflow but not shown
            for (const name of ["source", "first"]) {
                const w = find(this, name);
                if (!w) continue;
                w.hidden = true;
                w.options = { ...w.options, hidden: true };
                w.computeSize = () => [0, -4];
            }
            this.setSize([Math.max(this.size[0], 360), Math.max(this.size[1], 260)]);
        };

        // nodes saved with the first versions had a pause switch: their values do not
        // line up with the current widgets, so start them clean
        const onConfigure = nodeType.prototype.onConfigure;
        nodeType.prototype.onConfigure = function () {
            onConfigure?.apply(this, arguments);
            const mode = find(this, "mode");
            if (mode?.value === "edited") mode.value = MODES[1]; // name used in 1.7.0
            if (MODES.includes(mode?.value)) return;
            for (const [name, value] of [["mode", MODES[0]], ["edited", ""], ["source", ""]]) {
                const w = find(this, name);
                if (w) w.value = value;
            }
        };

        const onDrawForeground = nodeType.prototype.onDrawForeground;
        nodeType.prototype.onDrawForeground = function () {
            onDrawForeground?.apply(this, arguments);
            paint(this);
        };

        const onExecuted = nodeType.prototype.onExecuted;
        nodeType.prototype.onExecuted = function (message) {
            onExecuted?.apply(this, arguments);
            if (!message?.mi_text) return;
            // a text arrived: put it in the box
            for (const name of ["edited", "source"]) {
                const w = find(this, name);
                if (w) w.value = message.mi_text[0];
            }
            this.setDirtyCanvas(true, true);
            paint(this);
        };
    },
});
