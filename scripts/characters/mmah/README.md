# Character decompositions

`decompositions.txt` is an extract of `dictionary.txt` of [Make Me a Hanzi](https://github.com/skishore/makemeahanzi), commit `bddc96d41bef78427ed0e034e9f7e31d71fd1b92`: the `character` and `decomposition` fields of the 250 handwriting characters of HSK 1-3 and of every component those decompositions name. Nothing else is changed.

`dictionary.txt` is derived from [Unihan](http://unicode.org/charts/unihan.html) and [CJKlib](https://github.com/cburgmer/cjklib) and is licensed under the GNU Lesser General Public License, version 3 or later. `COPYING` and `LGPL` are the project's own licence files; the extract stays under that licence. `GPL` is the GNU General Public License, version 3, which the LGPL adds its permissions to.

It is used to find which characters share a component (`scripts/characters_export.py`), so `data/content/characters/groups.json` is derived from it.
