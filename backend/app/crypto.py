from cryptography.fernet import Fernet, InvalidToken, MultiFernet

PREFIX = "enc:v1:"
UNREADABLE = "[This note could not be decrypted]"


class NoteCipher:
    """Encrypts notes before they are stored and decrypts them on the way back.

    Fernet is authenticated encryption (AES-128-CBC plus an HMAC), so a tampered or wrongly keyed note
    is detected instead of coming back as garbage. The first key encrypts; every key can decrypt, which is
    how you rotate keys: put the new key first and keep the old one after it.
    """

    def __init__(self, keys: tuple[str, ...] | list[str]):
        self._fernet = MultiFernet([Fernet(key.encode()) for key in keys])

    def encrypt(self, text: str) -> str:
        if not text:
            return ""  # nothing to protect, and an empty column is easier to spot
        return PREFIX + self._fernet.encrypt(text.encode("utf-8")).decode("ascii")

    def decrypt(self, stored: str | None) -> str:
        if not stored:
            return ""
        if not stored.startswith(PREFIX):
            return stored  # written before encryption existed (for example by hand in the dashboard)
        try:
            return self._fernet.decrypt(stored[len(PREFIX):].encode("ascii")).decode("utf-8")
        except (InvalidToken, ValueError):
            return UNREADABLE
