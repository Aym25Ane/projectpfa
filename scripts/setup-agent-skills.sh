#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
TARGET_ROOT="$REPO_ROOT"
CREATE_TOP_LEVEL_SKILLS="1"

SKILLS=(
  "copywriting"
  "frontend-design"
  "vercel-react-best-practices"
  "web-design-guidelines"
)

TOOLS=(
  "agent"
  "claude"
  "cline"
  "codebuddy"
  "codex"
  "commandcode"
  "continue"
  "crush"
  "cursor"
  "factory"
  "gemini"
  "goose"
  "junie"
  "kilocode"
  "kiro"
  "kode"
  "mcpjam"
  "mux"
  "neovate"
  "opencode"
  "openhands"
  "pi"
  "pochi"
  "qoder"
  "qwen"
  "roo"
  "trae"
  "windsurf"
  "zencoder"
)

print_help() {
  cat <<'EOF'
Usage: scripts/setup-agent-skills.sh [options]

Creates local agent skill symlinks that point to .agents/skills.

Options:
  --target-root <path>  Create links under this root (default: repository root)
  --no-top-level        Do not create top-level ./skills links
  --help                Show this help message

Examples:
  scripts/setup-agent-skills.sh
  scripts/setup-agent-skills.sh --target-root /tmp/agent-skill-test
  scripts/setup-agent-skills.sh --no-top-level
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target-root)
      if [[ $# -lt 2 ]]; then
        echo "Error: --target-root requires a path argument." >&2
        exit 1
      fi
      TARGET_ROOT="$2"
      shift 2
      ;;
    --no-top-level)
      CREATE_TOP_LEVEL_SKILLS="0"
      shift
      ;;
    --help)
      print_help
      exit 0
      ;;
    *)
      echo "Error: unknown option '$1'." >&2
      print_help >&2
      exit 1
      ;;
  esac
done

if [[ ! -d "$TARGET_ROOT" ]]; then
  echo "Error: target root does not exist: $TARGET_ROOT" >&2
  exit 1
fi

SOURCE_SKILLS_DIR="$REPO_ROOT/.agents/skills"
if [[ ! -d "$SOURCE_SKILLS_DIR" ]]; then
  echo "Error: missing canonical skills directory: $SOURCE_SKILLS_DIR" >&2
  exit 1
fi

echo "Using canonical skills from: $SOURCE_SKILLS_DIR"
echo "Creating links under:        $TARGET_ROOT"

for skill in "${SKILLS[@]}"; do
  if [[ ! -d "$SOURCE_SKILLS_DIR/$skill" ]]; then
    echo "Error: missing skill '$skill' in $SOURCE_SKILLS_DIR" >&2
    exit 1
  fi
done

for tool in "${TOOLS[@]}"; do
  TOOL_SKILLS_DIR="$TARGET_ROOT/.${tool}/skills"
  mkdir -p "$TOOL_SKILLS_DIR"

  for skill in "${SKILLS[@]}"; do
    ln -sfn "$SOURCE_SKILLS_DIR/$skill" "$TOOL_SKILLS_DIR/$skill"
  done
done

if [[ "$CREATE_TOP_LEVEL_SKILLS" == "1" ]]; then
  mkdir -p "$TARGET_ROOT/skills"
  for skill in "${SKILLS[@]}"; do
    ln -sfn "$SOURCE_SKILLS_DIR/$skill" "$TARGET_ROOT/skills/$skill"
  done
fi

echo "Done. Sample verification:"
echo "  ls -la \"$TARGET_ROOT/.cursor/skills\""
echo "  ls -la \"$TARGET_ROOT/.claude/skills\""
echo "  ls -la \"$TARGET_ROOT/.opencode/skills\""
