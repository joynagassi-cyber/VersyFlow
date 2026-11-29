"""Run with python3 -m unittest discover -s tests/unit/i18n -p 'test_*.py'."""
import importlib.util
from pathlib import Path
import unittest

SPEC = importlib.util.spec_from_file_location('drafts', Path('scripts/i18n/collect-machine-drafts.py'))
DRAFTS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(DRAFTS)


class DraftSafetyTests(unittest.TestCase):
    def test_roundtrip_preserves_formatter_and_duplicate_tokens(self):
        source = '{{count, worldInteger}} / {{count, worldInteger}}'
        translated = DRAFTS.protect(source)
        self.assertEqual(DRAFTS.restore(translated + ' avis', source), (source + ' avis', 'machine-draft'))

    def test_rejects_missing_or_duplicated_token(self):
        source = '{{count}} reviews'
        token = DRAFTS.protect('{{count}}')
        self.assertEqual(DRAFTS.restore('Avis', source)[1], 'placeholder-damaged')
        self.assertEqual(DRAFTS.restore(token + token + ' avis', source)[1], 'placeholder-damaged')

    def test_never_imports_loading_or_service_errors(self):
        for value in ['', 'Loading...', '#VALUE!', '#ERROR!', '=GOOGLETRANSLATE(A1)']:
            self.assertEqual(DRAFTS.restore(value, 'Save')[1], 'unresolved')

    def test_keeps_identical_source_for_explicit_review(self):
        self.assertEqual(DRAFTS.restore('Bible', 'Bible'), (None, 'identical-source-needs-review'))

    def test_guards_legacy_single_braced_interpolation(self):
        self.assertEqual(DRAFTS.restore('Il y a {nombre} jours', '{count} days ago')[1], 'legacy-placeholder-damaged')
        self.assertEqual(DRAFTS.restore('Il y a {count} jours', '{count} days ago')[1], 'machine-draft')

    def test_rejects_extra_token_without_source_variables(self):
        self.assertEqual(DRAFTS.restore('Enregistrer VFVAR123X', 'Save')[1], 'placeholder-damaged')


if __name__ == '__main__':
    unittest.main()
