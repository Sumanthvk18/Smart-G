from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import JSONResponse, RedirectResponse

from scripts.constants.app_configuration import BASE_URL, COOKIE_NAME, COOKIE_SECURE, SESSION_HOURS
from scripts.constants.app_constants import Endpoints, ErrorCodes, ServiceTags, failed, success
from scripts.core.handlers.officer_handler import OfficerHandler
from scripts.core.models.officer_model import (
    AddVehicle,
    DashboardSummary,
    ListHouseholds,
    ListSubmissions,
    OfficerLogin,
    SubmissionCalendar,
    SubmissionFilters,
)
from scripts.logging.log_module import logger
from scripts.utils.auth import create_token, officer_required

OfficerService = APIRouter(prefix=BASE_URL, tags=ServiceTags.officer)
handler = OfficerHandler()


@OfficerService.post(Endpoints.officer_login)
def officer_login(input_json: OfficerLogin):
    if not handler.check_login(input_json.email, input_json.password):
        logger.info("Failed officer login")
        return JSONResponse(failed("Incorrect email or password", ErrorCodes.invalid_login), status_code=401)
    response = JSONResponse(success("Logged in", {"email": input_json.email.lower()}))
    response.set_cookie(
        key=COOKIE_NAME,
        value=create_token(input_json.email.lower()),
        max_age=SESSION_HOURS * 3600,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
    return response


@OfficerService.post(Endpoints.officer_logout)
def officer_logout():
    response = JSONResponse(success("Logged out"))
    response.delete_cookie(COOKIE_NAME, path="/")
    return response


@OfficerService.post(Endpoints.dashboard_summary)
def dashboard_summary(input_json: DashboardSummary, officer=Depends(officer_required)):
    return handler.dashboard_summary(input_json)


@OfficerService.post(Endpoints.list_submissions)
def list_submissions(input_json: ListSubmissions, officer=Depends(officer_required)):
    return handler.list_submissions(input_json)


@OfficerService.post(Endpoints.list_households)
def list_households(input_json: ListHouseholds, officer=Depends(officer_required)):
    return handler.list_households(input_json)


@OfficerService.post(Endpoints.export_submissions)
def export_submissions(input_json: SubmissionFilters, officer=Depends(officer_required)):
    text, filename = handler.export_submissions(input_json)
    return Response(content=text.encode("utf-8"), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@OfficerService.post(Endpoints.submission_calendar)
def submission_calendar(input_json: SubmissionCalendar, officer=Depends(officer_required)):
    return handler.submission_calendar(input_json.month)


@OfficerService.post(Endpoints.list_vehicles)
def list_vehicles(officer=Depends(officer_required)):
    return handler.list_vehicles()


@OfficerService.post(Endpoints.add_vehicle)
def add_vehicle(input_json: AddVehicle, officer=Depends(officer_required)):
    return handler.add_vehicle(input_json)


# GET, because an <img> tag can't send a POST.
# Photos in the bucket: redirect to a short-lived signed link, so the image loads straight
# from storage. The browser may reuse the redirect for 50 minutes; the link is valid for 60.
@OfficerService.get(Endpoints.submission_photo)
def submission_photo(submission_id: int, officer=Depends(officer_required)):
    found = handler.submission_photo(submission_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Photo not found")
    kind, value = found
    if kind == "url":
        return RedirectResponse(value, status_code=302, headers={"Cache-Control": "private, max-age=3000"})
    photo, mime = value
    return Response(content=photo, media_type=mime, headers={"Cache-Control": "private, max-age=86400"})
