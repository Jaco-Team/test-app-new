from pathlib import Path
import sqlite3
import unittest


PATCH = Path(__file__).resolve().parents[2] / "docs/sql/birthday-promotion-seo.sql"
ORIGINAL = ("«Дарим ролл в день рождения»! К вашему дню рождения приготовили подарок — "
            "фирменный ролл Жако с лососем, огурцом и сыром. Используйте промокод и получите ролл к заказу бесплатно.")


class PromotionTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.execute("""CREATE TABLE banners_new (
            id INT, city_id INT, link TEXT, is_active INT, is_active_actii INT, seo_desc TEXT
        )""")
        self.db.executemany("INSERT INTO banners_new VALUES (?, ?, ?, 1, 1, ?)", [
            (11, 1, "S_dnem_rozhdeniia", ORIGINAL),
            (84, 2, "s_dnem_rozhdeniia", ORIGINAL),
            (85, 2, "s_dnem_rozhdeniia", ORIGINAL),
        ])

    def test_descriptions_are_local_and_update_is_idempotent(self):
        sql = PATCH.read_text()
        self.assertEqual(self.db.execute(sql).rowcount, 2)
        self.assertEqual(self.db.execute(sql).rowcount, 0)
        rows = dict(self.db.execute("SELECT id, seo_desc FROM banners_new"))
        self.assertIn("Тольятти", rows[11])
        self.assertIn("Самаре", rows[84])
        self.assertNotEqual(rows[11], rows[84])
        self.assertEqual(rows[85], ORIGINAL)

    def test_preserves_new_editor_copy_and_inactive_campaigns(self):
        self.db.execute("UPDATE banners_new SET seo_desc = 'Новое описание' WHERE id = 11")
        self.db.execute("UPDATE banners_new SET is_active = 0 WHERE id = 84")
        self.assertEqual(self.db.execute(PATCH.read_text()).rowcount, 0)
