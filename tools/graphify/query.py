#!/usr/bin/env python3
"""Consulta local limitada do grafo Graphify sem dependências externas."""
import argparse
import json
import re
from collections import defaultdict, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def words(value):
    return re.findall(r"[a-z0-9_]+", value.casefold())


def search(graph, question, limit, depth):
    nodes = {node["id"]: node for node in graph["nodes"]}
    terms = words(question)
    if not terms:
        return []
    adjacency = defaultdict(list)
    for edge in graph["links"]:
        left, right = edge["source"], edge["target"]
        if left in nodes and right in nodes:
            adjacency[left].append((right, edge))
            adjacency[right].append((left, edge))

    def score(node):
        label = node.get("label", "").casefold()
        path = node.get("source_file", "").casefold()
        return sum(10 if term == label.rstrip("()") else
                   5 if term in label else 2 if term in path else 0
                   for term in terms)

    hits = sorted((node for node in nodes.values() if score(node)),
                  key=lambda node: (-score(node), node["id"]))
    seeds = hits[:min(5, limit)]
    queue = deque((node["id"], 0, None) for node in seeds)
    seen = {node["id"] for node in seeds}
    result = []
    while queue and len(result) < limit:
        current, distance, edge = queue.popleft()
        result.append((nodes[current], edge))
        if distance >= depth:
            continue
        neighbors = sorted(adjacency[current], key=lambda row: (
            row[1].get("confidence") != "EXTRACTED",
            -score(nodes[row[0]]), row[0]))
        for other, link in neighbors:
            if other not in seen:
                seen.add(other)
                queue.append((other, distance + 1, link))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("question", help="Símbolos ou nomes de arquivos (ex.: GameSession)")
    parser.add_argument("--limit", type=int, default=20, choices=range(1, 51),
                        metavar="1..50")
    parser.add_argument("--depth", type=int, default=1, choices=range(3))
    parser.add_argument("--graph", type=Path, default=ROOT / "graphify-out/graph.json")
    args = parser.parse_args()
    try:
        graph = json.loads(args.graph.read_text(encoding="utf-8"))
        rows = search(graph, args.question, args.limit, args.depth)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        parser.exit(2, f"Grafo inválido ou indisponível: {exc}\n")
    if not rows:
        print("Sem correspondência; use o índice documental ou busca textual focada.")
    for node, edge in rows:
        relation = ""
        if edge:
            relation = f" | {edge.get('relation', '?')} ({edge.get('confidence', '?')})"
        print(f"{node.get('label', node['id'])} | {node.get('source_file', '?')}:"
              f"{node.get('source_location', '?')}{relation}")


if __name__ == "__main__":
    main()
