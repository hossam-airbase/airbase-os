import os
import sys
from types import ModuleType
import unittest
from unittest.mock import patch

from airbase.api_service import create_app


class ApiServiceFactoryTests(unittest.TestCase):
    def test_project_id_is_mandatory(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaisesRegex(RuntimeError, "AIRBASE_FIREBASE_PROJECT_ID is required"):
                create_app()

    def test_admin_app_project_must_match_configuration(self):
        class FakeApp:
            project_id = "wrong-project"

        fake = ModuleType("firebase_admin")
        fake.get_app = lambda: FakeApp()
        fake.initialize_app = lambda **kwargs: FakeApp()
        with patch.dict(os.environ, {"AIRBASE_FIREBASE_PROJECT_ID": "airbase-os-development"}):
            with patch.dict(sys.modules, {"firebase_admin": fake}):
                with self.assertRaisesRegex(RuntimeError, "does not match"):
                    create_app()


if __name__ == "__main__":
    unittest.main()
