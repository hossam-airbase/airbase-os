from runpy import run_path
from pathlib import Path
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "accept_capital_demo_auth.py"
mask_account_id = run_path(str(SCRIPT))["mask_account_id"]


class CapitalDemoAcceptanceLogMaskingTests(unittest.TestCase):
    def test_masks_long_account_identifier_except_last_four_characters(self):
        self.assertEqual(mask_account_id("DEMO-ACCOUNT-123456"), "****3456")

    def test_masks_short_identifier_without_disclosing_characters(self):
        self.assertEqual(mask_account_id("A12"), "****")

    def test_missing_identifier_is_reported_without_fabrication(self):
        self.assertEqual(mask_account_id(None), "UNREPORTED")


if __name__ == "__main__":
    unittest.main()
