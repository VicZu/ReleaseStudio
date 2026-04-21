"""RS-5: Generate package tree structure before build."""
from dataclasses import dataclass, field
from .manifest_builder import ReleaseConfig


@dataclass
class TreeNode:
    name: str
    is_dir: bool = True
    children: list["TreeNode"] = field(default_factory=list)
    note: str = ""  # e.g. "(generated)", "(optional)"

    def add(self, child: "TreeNode") -> "TreeNode":
        self.children.append(child)
        return child

    def dir(self, name: str, note: str = "") -> "TreeNode":
        node = TreeNode(name=name.rstrip("/"), is_dir=True, note=note)
        self.children.append(node)
        return node

    def file(self, name: str, note: str = "") -> None:
        self.children.append(TreeNode(name=name, is_dir=False, note=note))


def build_package_tree(cfg: ReleaseConfig) -> TreeNode:
    """Return a TreeNode tree matching the expected release output structure."""
    root = TreeNode(name=cfg.pkg_name)
    has_annotations = any(r.annotation_present for r in cfg.selected_runs)

    # Top-level files
    root.file("README.md", "(generated)")
    root.file("manifest.json", "(generated)")
    if cfg.artifacts.get("classes_file"):
        root.file("classes.txt", "(generated)")
    if cfg.artifacts.get("cover_image"):
        root.file("cover.jpg", "(selected)")
    if cfg.artifacts.get("checksums"):
        root.file("checksums.sha256", "(generated)")

    # Variants
    variants_dir = root.dir("variants/")
    for v in cfg.variants:
        if not v.enabled:
            continue
        vdir = variants_dir.dir(f"{v.name}/")
        if v.transforms.get("meta_only"):
            # meta-only variant: no images, just annotations + manifest
            if has_annotations:
                vdir.dir("annotations/")
            vdir.file("README.md", "(variant)")
        else:
            for split in ("train", "val", "test"):
                sdir = vdir.dir(f"{split}/")
                sdir.dir("images/")
                if has_annotations and cfg.artifacts.get("ann_sam") or cfg.artifacts.get("ann_coco") or cfg.artifacts.get("ann_yolo"):
                    sdir.dir("annotations/")
                if has_annotations and cfg.artifacts.get("overlays"):
                    sdir.dir("overlays/")

    # Calibration
    if cfg.artifacts.get("calibration"):
        root.dir("_calibration/")

    return root


def render_tree(node: TreeNode, prefix: str = "", is_last: bool = True) -> list[str]:
    """Render tree to lines of text (ASCII tree format)."""
    lines: list[str] = []
    connector = "`-- " if is_last else "|-- "
    suffix = "/" if node.is_dir else ""
    note = f"  {node.note}" if node.note else ""
    if prefix == "":
        lines.append(f"{node.name}{suffix}{note}")
    else:
        lines.append(f"{prefix}{connector}{node.name}{suffix}{note}")

    child_prefix = prefix + ("    " if is_last else "|   ")
    for i, child in enumerate(node.children):
        is_child_last = i == len(node.children) - 1
        lines.extend(render_tree(child, child_prefix, is_child_last))

    return lines


def tree_to_text(cfg: ReleaseConfig) -> str:
    root = build_package_tree(cfg)
    return "\n".join(render_tree(root))


def tree_to_dict(node: TreeNode) -> dict:
    """Serialize tree to JSON-friendly dict for API response."""
    result: dict = {"name": node.name, "is_dir": node.is_dir}
    if node.note:
        result["note"] = node.note
    if node.children:
        result["children"] = [tree_to_dict(c) for c in node.children]
    return result
