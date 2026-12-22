from comfy_execution.graph_utils import ExecutionBlocker


class MI_text_edit:
    """Shows an incoming text (e.g. the answer of a text model) and lets you take it over.

    original: the text goes straight on and the box is read only.
    edit: you can change the box, and your text is used; new incoming texts are ignored,
    so the model is not asked and your changes are never overwritten. With an empty box
    the first text is fetched and the flow stops there so you can edit it.

    With nothing connected to the input, the text in the box is sent on.

    FIRST on: the flow starts here. What comes before is not run and the box text is sent on.

    The `mode` and FIRST buttons and the hidden `source` widget are handled by js/mi_text_edit.js.
    """

    DESCRIPTION = (
        "original: the incoming text goes straight on. "
        "edit: change the text and it is used instead; new incoming texts are ignored. "
        "FIRST on: the nodes before this one are not run; the box text is used."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "mode": ("MI_TEXT_MODE", {"default": "original"}),
                "edited": ("STRING", {"multiline": True, "default": ""}),
                "source": ("STRING", {"default": ""}),  # last text received
                "first": ("BOOLEAN", {"default": False}),  # last, to keep saved values in place
            },
            "optional": {
                # lazy: not requested (so the model does not run) while your text is in use
                "text": ("STRING", {"forceInput": True, "lazy": True}),
            },
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("text",)
    FUNCTION = "run"
    OUTPUT_NODE = True
    CATEGORY = "MI nodes"

    # `text` is absent from kwargs when nothing is connected, and None until it is requested
    def check_lazy_status(self, mode, edited, source, first=False, **kwargs):
        if first or (mode in ("edit", "edited") and edited.strip()):
            return []
        return ["text"] if "text" in kwargs and kwargs["text"] is None else []

    def run(self, mode, edited, source, first=False, **kwargs):
        if first and not edited.strip():
            return {"result": (ExecutionBlocker("MI Text Edit: FIRST is on and the box is empty."),)}
        if first or (mode in ("edit", "edited") and edited.strip()):
            return {"result": (edited,)}
        if "text" not in kwargs:  # nothing connected: the box is the text
            if edited.strip():
                return {"result": (edited,)}
            return {"result": (ExecutionBlocker("MI Text Edit: nothing is connected and the box is empty."),)}
        text = kwargs["text"] or ""
        # in edit mode with an empty box: show the text and wait for your changes
        out = ExecutionBlocker(None) if mode in ("edit", "edited") else text
        return {"ui": {"mi_text": [text]}, "result": (out,)}


NODE_CLASS_MAPPINGS = {"MI_text_edit": MI_text_edit}
NODE_DISPLAY_NAME_MAPPINGS = {"MI_text_edit": "MI Text Edit"}
