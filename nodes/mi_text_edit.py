from comfy_execution.graph_utils import ExecutionBlocker


class MI_text_edit:
    """Shows an incoming text (e.g. the answer of a text model) in a box you can edit.

    With `pause` on, a new text stops the flow: edit it and run again to continue with your
    version, without asking the model again. The hidden `source` and `hold` widgets are
    managed by js/mi_text_edit.js and saved with the workflow.
    """

    DESCRIPTION = (
        "Shows the incoming text in an editable box and outputs your version. "
        "With pause on, the flow stops when a new text arrives: edit it and press Run again."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                # lazy: not requested (so the model does not run) when continuing after a pause
                "text": ("STRING", {"forceInput": True, "lazy": True}),
                "edited": ("STRING", {"multiline": True, "default": ""}),
                "pause": ("BOOLEAN", {"default": True,
                                      "tooltip": "Stop on a new text so you can edit it before it goes on."}),
                "source": ("STRING", {"default": ""}),  # last text received
                "hold": ("BOOLEAN", {"default": False}),  # paused: next run uses your text
            },
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("text",)
    FUNCTION = "run"
    OUTPUT_NODE = True
    CATEGORY = "MI nodes"

    def check_lazy_status(self, edited, pause, source, hold, text=None):
        if hold:  # also when pause was switched off after pausing
            return []
        return ["text"] if text is None else []

    def run(self, edited, pause, source, hold, text=None):
        if hold:  # also when pause was switched off after pausing
            return {"ui": {"mi_text_resumed": [True]}, "result": (edited,)}
        text = text or ""
        if text == source:
            # same text as last time: keep your edits
            return {"result": (edited,)}
        out = ExecutionBlocker(None) if pause else text
        return {"ui": {"mi_text": [text]}, "result": (out,)}


NODE_CLASS_MAPPINGS = {"MI_text_edit": MI_text_edit}
NODE_DISPLAY_NAME_MAPPINGS = {"MI_text_edit": "MI Text Edit"}
