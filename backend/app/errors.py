"""Rejected requests and missing records, and the responses they become."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class Rejected(Exception):
    """A request that can't be carried out, with a message for each field at fault."""

    def __init__(self, message: str = "Some details need fixing", **fields: str):
        super().__init__(message)
        self.message = message
        self.fields = fields


class Missing(Exception):
    def __init__(self, record: str):
        super().__init__(record)
        self.message = f"This {record} no longer exists"


def add_error_responses(app: FastAPI) -> None:
    @app.exception_handler(Rejected)
    def rejected(_request: Request, error: Rejected):
        return JSONResponse({"message": error.message, "fields": error.fields}, 422)

    @app.exception_handler(Missing)
    def missing(_request: Request, error: Missing):
        return JSONResponse({"message": error.message}, 404)

    @app.exception_handler(RequestValidationError)
    def invalid(_request: Request, error: RequestValidationError):
        if any(problem["loc"][0] == "path" for problem in error.errors()):
            # An address such as /deals/abc, which can't belong to any record
            return JSONResponse({"message": "This record doesn't exist"}, 404)
        fields = {}
        for problem in error.errors():
            # Our own checks have a plain message. Pydantic's built-in ones are too technical to show.
            plain = problem["msg"] if problem["type"] == "field" else "This value can't be used"
            fields.setdefault(str(problem["loc"][-1]), plain)
        return JSONResponse({"message": "Some details need fixing", "fields": fields}, 422)
