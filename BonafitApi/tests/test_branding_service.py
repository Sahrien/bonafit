from io import BytesIO

from fastapi import UploadFile

from app.errors import BusinessError
from app.schemas import BrandingTypographyWrite, BrandingWrite
from app.services.branding import BrandingService


def test_get_creates_default_branding(branding_service: BrandingService) -> None:
    branding = branding_service.get_branding()
    assert branding.id == "branding"
    assert branding.studioName == "Bonafit"
    assert branding.slogan == "Wellness & Longevity"
    assert branding.primaryHex == "#0f766e"
    assert branding.primaryHexDark == "#5eead4"
    assert branding.primaryContainerHex == "#c2d7d3"
    assert branding.primaryContainerHexDark == "#134e4a"
    assert branding.surfaceHexDark == "#1c1917"
    assert branding.logoUrl is None
    assert branding.logoDarkUrl is None
    assert branding.faviconDarkUrl is None


def test_update_branding(branding_service: BrandingService) -> None:
    updated = branding_service.update_branding(
        BrandingWrite(
            studioName=" Studio Norte ",
            slogan="Fuerza",
            primaryHex="#112233",
            primaryHexDark="#AABBCC",
            primaryContainerHex="#DDEEFF",
            primaryContainerHexDark="#223344",
            accentHex="#AABBCC",
            accentHexDark="#DDEEFF",
            surfaceHex="#F5F3F0",
            surfaceHexDark="#101010",
            colorScheme="dark",
            headingFont="playfair",
            bodyFont="manrope",
        )
    )
    assert updated.studioName == "Studio Norte"
    assert updated.primaryHex == "#112233"
    assert updated.primaryHexDark == "#aabbcc"
    assert updated.primaryContainerHex == "#ddeeff"
    assert updated.primaryContainerHexDark == "#223344"
    assert updated.surfaceHexDark == "#101010"
    assert updated.colorScheme == "dark"
    assert updated.headingFont == "playfair"
    assert updated.bodyFont == "manrope"
    assert branding_service.get_branding().studioName == "Studio Norte"


def test_save_logo(branding_service: BrandingService) -> None:
    upload = UploadFile(filename="mark.png", file=BytesIO(b"\x89PNG"), headers={"content-type": "image/png"})
    updated = branding_service.save_asset("logo", upload)
    assert updated.logoUrl == "/uploads/branding/logo.png"


def test_delete_logo(branding_service: BrandingService) -> None:
    upload = UploadFile(filename="mark.png", file=BytesIO(b"\x89PNG"), headers={"content-type": "image/png"})
    branding_service.save_asset("logo", upload)
    logo = branding_service._uploads_dir / "branding" / "logo.png"
    assert logo.is_file()
    updated = branding_service.delete_asset("logo")
    assert updated.logoUrl is None
    assert not logo.exists()
    assert branding_service.get_branding().logoUrl is None


def test_update_typography(branding_service: BrandingService) -> None:
    updated = branding_service.update_typography(
        BrandingTypographyWrite(headingFont="playfair", bodyFont="manrope")
    )
    assert updated.headingFont == "playfair"
    assert updated.bodyFont == "manrope"
    reloaded = branding_service.get_branding()
    assert reloaded.headingFont == "playfair"
    assert reloaded.bodyFont == "manrope"


def test_save_and_delete_dark_logo(branding_service: BrandingService) -> None:
    upload = UploadFile(
        filename="mark-dark.png",
        file=BytesIO(b"\x89PNG"),
        headers={"content-type": "image/png"},
    )
    updated = branding_service.save_asset("logoDark", upload)
    assert updated.logoDarkUrl == "/uploads/branding/logo-dark.png"
    dark_logo = branding_service._uploads_dir / "branding" / "logo-dark.png"
    assert dark_logo.is_file()

    updated = branding_service.delete_asset("logoDark")
    assert updated.logoDarkUrl is None
    assert not dark_logo.exists()
    assert branding_service.get_branding().logoDarkUrl is None


def test_save_and_delete_dark_favicon(branding_service: BrandingService) -> None:
    upload = UploadFile(
        filename="favicon-dark.png",
        file=BytesIO(b"\x89PNG"),
        headers={"content-type": "image/png"},
    )
    updated = branding_service.save_asset("faviconDark", upload)
    assert updated.faviconDarkUrl == "/uploads/branding/favicon-dark.png"
    dark_favicon = branding_service._uploads_dir / "branding" / "favicon-dark.png"
    assert dark_favicon.is_file()

    updated = branding_service.delete_asset("faviconDark")
    assert updated.faviconDarkUrl is None
    assert not dark_favicon.exists()
    assert branding_service.get_branding().faviconDarkUrl is None


def test_rejects_large_and_unknown_files(branding_service: BrandingService) -> None:
    huge = UploadFile(
        filename="mark.png",
        file=BytesIO(b"x" * (512 * 1024 + 2)),
        headers={"content-type": "image/png"},
    )
    try:
        branding_service.save_asset("logo", huge)
        raise AssertionError("expected BusinessError")
    except BusinessError as exc:
        assert exc.code == "branding.fileTooLarge"

    bad = UploadFile(filename="note.txt", file=BytesIO(b"hello"), headers={"content-type": "text/plain"})
    try:
        branding_service.save_asset("logo", bad)
        raise AssertionError("expected BusinessError")
    except BusinessError as exc:
        assert exc.code == "branding.invalidFileType"
