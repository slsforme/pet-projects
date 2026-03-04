#!/bin/bash

# Script: auto_cleaner.sh
# Purpose: Automated cleanup of predefined directories
# Usage: sudo ./auto_cleaner.sh

# Fixed directories to clean
TARGET_DIRS=(
  "./postgres-data"
  "./redis-data/*"
)

# Root privileges check
if [ "$EUID" -ne 0 ]; then
  echo "ERROR: Root privileges required! Use:"
  echo "  sudo $0"
  exit 1
fi

# Protected patterns (absolute paths)
PROTECTED_PATTERNS=(
  "/$"        # Root directory
  "/home"     # Home directories
  "/etc"      # System configuration
  "/var"      # System logs
  "/usr"      # Installed programs
  "/boot"     # Boot files
)

# Safety check function
is_dangerous() {
  local abs_path=$(realpath "$1")
  for pattern in "${PROTECTED_PATTERNS[@]}"; do
    if [[ "$abs_path" =~ $pattern ]]; then
      return 0
    fi
  done
  return 1
}

# Main cleanup function
clean_directory() {
  local dir="$1"
  
  if [ ! -d "$dir" ]; then
    echo "WARNING: Directory $dir does not exist"
    return
  fi

  if is_dangerous "$dir"; then
    echo "BLOCKED: Attempt to clean a protected system directory!"
    return
  fi

  read -p "Clean $dir? [y/N] " -n 1 -r
  echo
  [[ $REPLY =~ ^[Yy]$ ]] || return

  echo "Cleaning: $dir..."
  if find "$dir" -mindepth 1 -delete 2>/dev/null; then
    echo "Successfully cleaned"
  else
    echo "ERROR: Failed to clean $dir"
  fi
}

# Start cleanup process
echo "=== Safe Directory Cleaner ==="
for target in "${TARGET_DIRS[@]}"; do
  clean_directory "$target"
done

echo "=== Operation completed ==="