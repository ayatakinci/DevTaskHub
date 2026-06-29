/**
 * Trie for prefix-based search over task/project titles.
 * Stores IDs at terminal nodes so callers resolve full records.
 */
class TrieNode {
  children = new Map<string, TrieNode>();
  ids: string[] = [];
}

export class Trie {
  private root = new TrieNode();

  insert(word: string, id: string): void {
    let node = this.root;
    for (const ch of word.toLowerCase()) {
      if (!node.children.has(ch)) {
        node.children.set(ch, new TrieNode());
      }
      node = node.children.get(ch);
    }
    node.ids.push(id);
  }

  /** Returns all IDs whose associated word starts with prefix — O(prefix + results) */
  search(prefix: string): string[] {
    let node = this.root;
    for (const ch of prefix.toLowerCase()) {
      if (!node.children.has(ch)) return [];
      node = node.children.get(ch);
    }
    return this.collectIds(node);
  }

  private collectIds(node: TrieNode): string[] {
    const result: string[] = [...node.ids];
    for (const child of node.children.values()) {
      result.push(...this.collectIds(child));
    }
    return result;
  }

  remove(word: string, id: string): void {
    this.deleteHelper(this.root, word.toLowerCase(), id, 0);
  }

  private deleteHelper(node: TrieNode, word: string, id: string, depth: number): boolean {
    if (depth === word.length) {
      node.ids = node.ids.filter((i) => i !== id);
      return node.ids.length === 0 && node.children.size === 0;
    }
    const ch = word[depth];
    const child = node.children.get(ch);
    if (!child) return false;
    const shouldDelete = this.deleteHelper(child, word, id, depth + 1);
    if (shouldDelete) node.children.delete(ch);
    return node.ids.length === 0 && node.children.size === 0;
  }
}
