import json
import re
import unittest
from pathlib import Path


DATA = Path(__file__).resolve().parents[1] / "data"


def read_data(name):
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


class KanjiMeaningTests(unittest.TestCase):
    def test_lookup_definitions(self):
        dictionary = read_data("han_viet_map")
        for glyph, entry in dictionary.items():
            with self.subTest(glyph=glyph):
                meaning = entry["meaning_vi"].strip()
                self.assertTrue(meaning)
                self.assertIsNone(re.search(r"[\u3040-\u30ff\u3400-\u9fff\[\]]", meaning))
        self.assertIn("mười nghìn", dictionary["万"]["meaning_vi"])
        self.assertIn("vàng", dictionary["金"]["meaning_vi"])
        self.assertIn("ruộng", dictionary["田"]["meaning_vi"])

    def test_books_and_lessons(self):
        dictionary = read_data("han_viet_map")
        books = read_data("book1") + read_data("book2")
        self.assertEqual(books, read_data("kanji_all"))
        cards = {card["id"]: card for card in books + read_data("worksheet_cards")}
        for card in cards.values():
            with self.subTest(card=card["id"]):
                self.assertEqual(card["meaning_vi"], dictionary[card["kanji"]]["meaning_vi"])
        for lesson in read_data("worksheet_lessons"):
            for card_id in lesson["ids"]:
                self.assertIn(card_id, cards)
        self.assertEqual(cards["b1-12-10"]["kanji"], "央")
        self.assertEqual(cards["b1-29-12"]["kanji"], "束")


if __name__ == "__main__":
    unittest.main()
