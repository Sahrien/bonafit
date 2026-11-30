from datetime import UTC, datetime
from unittest import mock

from app.schemas import BrandingOut, BrandingTypographyWrite, BrandingWrite
from app.services.branding import BrandingService
from tests.api import AUTH, api

BRANDING = BrandingOut(
    id="branding",
    studioName="Bonafit",
    slogan="Wellness & Longevity",
    primaryHex="#0f766e",
    primaryHexDark="#5eead4",
    primaryContainerHex="#c2d7d3",
    primaryContainerHexDark="#134e4a",
    accentHex="#c2410c",
    accentHexDark="#fb923c",
    surfaceHex="#f5f3f0",
    surfaceHexDark="#1c1917",
    colorScheme="light",
    headingFont="inter",
    bodyFont="inter",
    logoUrl=None,
    logoDarkUrl=None,
    faviconUrl=None,
    faviconDarkUrl=None,
    updatedAt=datetime(2026, 9, 18, tzinfo=UTC),
)


def test_get_branding_is_public() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.get_branding.return_value = BRANDING
    with api(branding=branding) as http:
        response = http.get("/branding")
    assert response.status_code == 200
    assert response.json()["studioName"] == "Bonafit"
    branding.get_branding.assert_called_once()


def test_put_branding_requires_admin() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.update_branding.return_value = BRANDING.model_copy(update={"studioName": "Norte"})
    with api(branding=branding) as http:
        response = http.put(
            "/branding",
            json={
                "studioName": "Norte",
                "slogan": "Fuerza",
                "primaryHex": "#112233",
                "primaryHexDark": "#aabbcc",
                "primaryContainerHex": "#ddeeff",
                "primaryContainerHexDark": "#223344",
                "accentHex": "#aabbcc",
                "accentHexDark": "#ddeeff",
                "surfaceHex": "#f5f3f0",
                "surfaceHexDark": "#101010",
                "colorScheme": "system",
                "headingFont": "playfair",
                "bodyFont": "manrope",
            },
            headers=AUTH,
        )
    assert response.status_code == 200
    branding.update_branding.assert_called_once()
    payload = branding.update_branding.call_args.args[0]
    assert isinstance(payload, BrandingWrite)
    assert payload.studioName == "Norte"
    assert payload.primaryContainerHex == "#ddeeff"
    assert payload.surfaceHexDark == "#101010"


def test_put_typography_requires_admin() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.update_typography.return_value = BRANDING.model_copy(
        update={"headingFont": "playfair", "bodyFont": "manrope"}
    )
    with api(branding=branding) as http:
        response = http.put(
            "/branding/typography",
            json={"headingFont": "playfair", "bodyFont": "manrope"},
            headers=AUTH,
        )
    assert response.status_code == 200
    assert response.json()["headingFont"] == "playfair"
    branding.update_typography.assert_called_once()
    payload = branding.update_typography.call_args.args[0]
    assert isinstance(payload, BrandingTypographyWrite)
    assert payload.bodyFont == "manrope"


def test_upload_logo() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.save_asset.return_value = BRANDING.model_copy(update={"logoUrl": "/uploads/branding/logo.png"})
    with api(branding=branding) as http:
        response = http.post(
            "/branding/logo",
            files={"file": ("logo.png", b"png-bytes", "image/png")},
            headers=AUTH,
        )
    assert response.status_code == 200
    assert response.json()["logoUrl"] == "/uploads/branding/logo.png"
    branding.save_asset.assert_called_once()
    assert branding.save_asset.call_args.args[0] == "logo"


def test_delete_logo() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.delete_asset.return_value = BRANDING
    with api(branding=branding) as http:
        response = http.delete("/branding/logo", headers=AUTH)
    assert response.status_code == 200
    assert response.json()["logoUrl"] is None
    branding.delete_asset.assert_called_once_with("logo")


def test_upload_dark_logo() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.save_asset.return_value = BRANDING.model_copy(
        update={"logoDarkUrl": "/uploads/branding/logo-dark.png"}
    )
    with api(branding=branding) as http:
        response = http.post(
            "/branding/logo-dark",
            files={"file": ("logo-dark.png", b"png-bytes", "image/png")},
            headers=AUTH,
        )
    assert response.status_code == 200
    assert response.json()["logoDarkUrl"] == "/uploads/branding/logo-dark.png"
    branding.save_asset.assert_called_once()
    assert branding.save_asset.call_args.args[0] == "logoDark"


def test_delete_dark_logo() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.delete_asset.return_value = BRANDING
    with api(branding=branding) as http:
        response = http.delete("/branding/logo-dark", headers=AUTH)
    assert response.status_code == 200
    assert response.json()["logoDarkUrl"] is None
    branding.delete_asset.assert_called_once_with("logoDark")


def test_delete_favicon() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.delete_asset.return_value = BRANDING
    with api(branding=branding) as http:
        response = http.delete("/branding/favicon", headers=AUTH)
    assert response.status_code == 200
    assert response.json()["faviconUrl"] is None
    branding.delete_asset.assert_called_once_with("favicon")


def test_upload_dark_favicon() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.save_asset.return_value = BRANDING.model_copy(
        update={"faviconDarkUrl": "/uploads/branding/favicon-dark.png"}
    )
    with api(branding=branding) as http:
        response = http.post(
            "/branding/favicon-dark",
            files={"file": ("favicon-dark.png", b"png-bytes", "image/png")},
            headers=AUTH,
        )
    assert response.status_code == 200
    assert response.json()["faviconDarkUrl"] == "/uploads/branding/favicon-dark.png"
    branding.save_asset.assert_called_once()
    assert branding.save_asset.call_args.args[0] == "faviconDark"


def test_delete_dark_favicon() -> None:
    branding = mock.Mock(spec=BrandingService)
    branding.delete_asset.return_value = BRANDING
    with api(branding=branding) as http:
        response = http.delete("/branding/favicon-dark", headers=AUTH)
    assert response.status_code == 200
    assert response.json()["faviconDarkUrl"] is None
    branding.delete_asset.assert_called_once_with("faviconDark")
