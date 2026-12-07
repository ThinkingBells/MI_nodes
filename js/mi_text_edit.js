import { app } from "../../scripts/app.js";

const MODEL_COLOR = "#999"; // text from the model
const OWN_COLOR = "#fff"; // words you typed or changed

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
    }
    if (layer.parentElement !== area.parentElement) area.after(layer);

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

app.registerExtension({
    name: "MI_text_edit.Editor",

    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData.name !== "MI_text_edit") return;

        const find = (node, name) => node.widgets?.find((w) => w.name === name);

        const onNodeCreated = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            onNodeCreated?.apply(this, arguments);
            // internal state: saved with the workflow but not shown
            for (const name of ["source", "hold"]) {
                const w = find(this, name);
                if (!w) continue;
                w.hidden = true;
                w.options = { ...w.options, hidden: true };
                w.computeSize = () => [0, -4];
            }
            this.setSize([Math.max(this.size[0], 360), Math.max(this.size[1], 260)]);
        };

        // the first version saved the text box before the pause switch: put the values back
        const onConfigure = nodeType.prototype.onConfigure;
        nodeType.prototype.onConfigure = function (info) {
            onConfigure?.apply(this, arguments);
            const [edited, pause] = info?.widgets_values ?? [];
            if (typeof edited !== "string" || typeof pause !== "boolean") return;
            const e = find(this, "edited"), p = find(this, "pause");
            if (e) e.value = edited;
            if (p) p.value = pause;
        };

        const onDrawForeground = nodeType.prototype.onDrawForeground;
        nodeType.prototype.onDrawForeground = function () {
            onDrawForeground?.apply(this, arguments);
            paint(this);
        };

        const onExecuted = nodeType.prototype.onExecuted;
        nodeType.prototype.onExecuted = function (message) {
            onExecuted?.apply(this, arguments);
            const set = (name, value) => {
                const w = find(this, name);
                if (w) w.value = value;
            };
            if (message?.mi_text) {
                // a new text arrived: put it in the box
                const text = message.mi_text[0];
                set("edited", text);
                set("source", text);
                set("hold", !!find(this, "pause")?.value);
            } else if (message?.mi_text_resumed) {
                set("hold", false);
            }
            this.setDirtyCanvas(true, true);
            paint(this);
        };
    },
});
