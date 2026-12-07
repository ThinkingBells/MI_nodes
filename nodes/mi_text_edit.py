from comfy_execution.graph_utils import ExecutionBlocker


class MI_text_edit:
    """Shows an incoming text (e.g. the answer of a text model) and lets you take it over.

    original: the text goes straight on and the box is read only.
    edited: you can change the box, and your text is used; new incoming texts are ignored,
    so the model is not asked and your changes are never overwritten. With an empty box
    the first text is fetched and the flow stops there so you can edit it.

    The `mode` button and the hidden `source` widget are handled by js/mi_text_edit.js.
    """

    DESCRIPTION = (
        "original: the incoming text goes straight on. "
        "edited: change the text and it is used instead; new incoming texts are ignored."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                # lazy: not requested (so the model does not run) while your text is in use
                "text": ("STRING", {"forceInput": True, "lazy": True}),
                "mode": ("MI_TEXT_MODE", {"default": "original"}),
                "edited": ("STRING", {"multiline": True, "default": ""}),
                "source": ("STRING", {"default": ""}),  # last text received
            },
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("text",)
    FUNCTION = "run"
    OUTPUT_NODE = True
    CATEGORY = "MI nodes"

    def check_lazy_status(self, mode, edited, source, text=None):
        if mode == "edited" and edited.strip():
            return []
        return ["text"] if text is None else []

    def run(self, mode, edited, source, text=None):
        if mode == "edited" and edited.strip():
            return {"result": (edited,)}
        text = text or ""
        # in edited mode with an empty box: show the text and wait for your changes
        out = ExecutionBlocker(None) if mode == "edited" else text
        return {"ui": {"mi_text": [text]}, "result": (out,)}


NODE_CLASS_MAPPINGS = {"MI_text_edit": MI_text_edit}
NODE_DISPLAY_NAME_MAPPINGS = {"MI_text_edit": "MI Text Edit"}
