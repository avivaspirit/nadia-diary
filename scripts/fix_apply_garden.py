import pathlib, sys
p = pathlib.Path(__file__).resolve().parent / "apply_garden.py"
s = p.read_text(encoding="utf-8")

def rep(old, new):
    global s
    assert s.count(old) == 1, f"script anchor fail: {old[:60]!r} -> {s.count(old)}"
    s = s.replace(old, new)

rep('''(''' + "'''" + '''  renderGarden();
})();''' + "'''" + ''',
''' + "'''" + '''  warmPhotos().catch(function () {}).finally(function () { renderGarden(); });
})();''' + "'''" + ''', "init warm"),
])

# -------------------------------------------------------------------- garden.js''',
'''(''' + "'''" + '''  /* Initial render */
  renderGarden();
''' + "'''" + ''',
''' + "'''" + '''  /* Initial render — warm IndexedDB photo cache first so "idb:" refs display */
  warmPhotos().catch(() => {}).finally(() => renderGarden());
''' + "'''" + ''', "init warm"),
])

# -------------------------------------------------------------------- garden.js''')

rep('''(''' + "'''" + '''  renderGarden();
})();
''' + "'''" + ''',
''' + "'''" + '''  warmPhotos().catch(() => {}).finally(() => renderGarden());
})();
''' + "'''" + ''', "init warm"),
])

# -------------------------------------------------------------- garden-scene.js''',
'''(''' + "'''" + '''  render();

  if (window.DiaryMagic?.initReveals) {
    window.DiaryMagic.initReveals();
  }''' + "'''" + ''',
''' + "'''" + '''  warmPhotos().catch(() => {}).finally(() => render());

  if (window.DiaryMagic?.initReveals) {
    window.DiaryMagic.initReveals();
  }''' + "'''" + ''', "init warm"),
])

# -------------------------------------------------------------- garden-scene.js''')

rep('''(''' + "'''" + '''  render();
})();
''' + "'''" + ''',
''' + "'''" + '''  warmPhotos().catch(() => {}).finally(() => render());
})();
''' + "'''" + ''', "init warm"),
])''',
'''(''' + "'''" + '''  if (footerText && window.NADIA_DATA?.site?.footerLine) {
    footerText.textContent = window.NADIA_DATA.site.footerLine;
  }

  render();
''' + "'''" + ''',
''' + "'''" + '''  if (footerText && window.NADIA_DATA?.site?.footerLine) {
    footerText.textContent = window.NADIA_DATA.site.footerLine;
  }

  warmPhotos().catch(() => {}).finally(() => render());
''' + "'''" + ''', "init warm"),
])''')

p.write_text(s, encoding="utf-8")
print("script patched")
