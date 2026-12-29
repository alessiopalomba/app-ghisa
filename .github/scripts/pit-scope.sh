#!/usr/bin/env bash
# Decides what PIT analyses for a pull request. Reads the changed paths on stdin and prints one of:
#   skip        only documentation changed
#   all         something that can affect any class changed
#   a,b,...     the classes changed, or whose test changed
set -euo pipefail

root=io.github.alessiopalomba.ghisa
main=src/main/java
package_dir=$main/${root//.//}
classes=()

while IFS= read -r path; do
  if [[ $path =~ ^(docs/|[^/]+\.md$) ]]; then
    continue
  elif [[ $path == $package_dir/*.java ]]; then
    source=$path
  elif [[ $path =~ ^src/test/java/(.+)(Tests|Test|IT)\.java$ ]]; then
    source=$main/${BASH_REMATCH[1]}.java
    # a test that does not map to one class (integration, contract, deleted): run everything
    [[ -f $source && $source == $package_dir/* ]] || { echo all; exit; }
  else
    echo all
    exit
  fi
  [[ $source == */package-info.java ]] && continue
  [[ -f $source ]] || continue # deleted class: nothing left to mutate
  name=${source#"$main"/}
  name=${name%.java}
  name=${name//\//.}
  classes+=("$name" "$name\$*")
done

if ((${#classes[@]} == 0)); then
  echo skip
else
  printf '%s\n' "${classes[@]}" | awk '!seen[$0]++' | paste -sd, -
fi
