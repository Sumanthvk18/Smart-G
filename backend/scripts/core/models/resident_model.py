import re
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


def indian_mobile(value):
    """Accepts 9876543210, +91 98765 43210 or 09876543210; returns the 10 digits."""
    digits = re.sub(r"\D", "", value)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if not re.fullmatch(r"[6-9][0-9]{9}", digits):
        raise ValueError("Enter a 10-digit Indian mobile number")
    return digits


class VehicleDetails(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    code: str = Field(min_length=1, max_length=20)


class HouseholdDetails(BaseModel):
    """Fields shared by registration and edit."""
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=80)
    family_size: int = Field(ge=1, le=30)
    street: str = Field(min_length=1, max_length=100)
    address: str = Field(min_length=1, max_length=200)


class RegisterHousehold(HouseholdDetails):
    meter_no: str = Field(min_length=1, max_length=40)
    mobile: str

    @field_validator("mobile")
    @classmethod
    def check_mobile(cls, value):
        return indian_mobile(value)


class UpdateHousehold(HouseholdDetails):
    household_id: int
    mobile: Optional[str] = None  # empty keeps the current number

    @field_validator("mobile")
    @classmethod
    def check_mobile(cls, value):
        return indian_mobile(value) if value else None


class HouseholdByMeter(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    meter_no: str = Field(min_length=1, max_length=40)


class AddSubmission(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    household_id: int
    vehicle_code: str = Field(min_length=1, max_length=20)
    waste_type: Literal["wet", "dry", "sanitary"]
    photo: str = Field(min_length=1, max_length=3_000_000)  # base64, optionally as a data URL
    lat: Optional[float] = Field(default=None, ge=-90, le=90)
    lng: Optional[float] = Field(default=None, ge=-180, le=180)
