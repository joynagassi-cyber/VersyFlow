import importlib.util
from pathlib import Path
import unittest

SPEC = importlib.util.spec_from_file_location('grouped', Path('scripts/i18n/collect-grouped-drafts.py'))
GROUPED = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GROUPED)


class GroupedDraftTests(unittest.TestCase):
    def test_exact_markers_preserve_identity(self):
        source = 'VFSEG0000X\nSave\nVFSEG0001X\nCancel\n'
        result = GROUPED.split_group(source, 'VFSEG0000X\nEnregistrer\nVFSEG0001X\nAnnuler\n')
        self.assertEqual(result, {0: 'Enregistrer', 1: 'Annuler'})

    def test_missing_marker_does_not_shift_or_merge_translations(self):
        source = ''.join(f'VFSEG{i:04d}X\nText\n' for i in range(4))
        translated = 'VFSEG0000X\nA B\nVFSEG0002X\nC\nVFSEG0003X\nD'
        self.assertEqual(GROUPED.split_group(source, translated), {2: 'C', 3: 'D'})

    def test_rejects_duplicate_unknown_and_reordered_markers(self):
        source = 'VFSEG0000X\nSave\nVFSEG0001X\nCancel\n'
        for translated in ['VFSEG0000X\nA\nVFSEG0000X\nB', 'VFSEG9999X\nA', 'VFSEG0001X\nA\nVFSEG0000X\nB']:
            self.assertEqual(GROUPED.split_group(source, translated), {})

    def test_duplicate_identifier_is_never_assigned_but_unaffected_boundaries_survive(self):
        source = ''.join(f'VFSEG{i:04d}X\nText\n' for i in range(4))
        translated = 'VFSEG0000X\nA\nVFSEG0001X\nB\nVFSEG0001X\nnoise\nVFSEG0002X\nC\nVFSEG0003X\nD'
        self.assertEqual(GROUPED.split_group(source, translated), {0: 'A', 2: 'C', 3: 'D'})

    def test_unexpected_preamble_and_loading_are_not_translations(self):
        self.assertEqual(GROUPED.split_group('VFSEG0000X\nSave', 'Here is your translation: VFSEG0000X\nSauver'), {})
        self.assertEqual(GROUPED.split_group('VFSEG0000X\nSave', 'Loading...'), {})

    def test_all_variable_syntaxes_roundtrip(self):
        source = '{{count, worldInteger}} verses on {day}'
        protected = GROUPED.protect(source)
        translated = protected.replace('verses on', 'versets le')
        self.assertEqual(GROUPED.restore(source, translated), '{{count, worldInteger}} versets le {day}')
        self.assertIsNone(GROUPED.restore(source, translated.replace('VFP', 'BAD', 1)))

    def test_lost_last_boundary_cannot_contaminate_previous_key(self):
        source = 'VFSEG0000X\nA\nVFSEG0001X\nB\nVFSEG0002X\nC'
        self.assertEqual(GROUPED.split_group(source, 'VFSEG0000X\nAlpha\nVFSEG0001X\nBeta Gamma'), {0: 'Alpha'})


if __name__ == '__main__':
    unittest.main()
