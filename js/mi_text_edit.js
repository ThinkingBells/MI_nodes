import { app } from "../../scripts/app.js";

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
        };
    },
});
