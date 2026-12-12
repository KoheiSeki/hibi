from pydantic import Field

from misura.core.models import ApiModel


class ApiResponse[DataT](ApiModel):
    data: DataT


class HealthResponse(ApiModel):
    status: str


class EchoRequest(ApiModel):
    message: str = Field(min_length=1, max_length=2000)


class EchoResponse(ApiModel):
    message: str


class UserResponse(ApiModel):
    user_id: str


class ProtectedResourceResponse(ApiModel):
    value: str


class ApiResponseWithMeta[DataT, MetaT](ApiModel):
    data: DataT
    meta: MetaT


class CursorMeta(ApiModel):
    next_cursor: str | None
    has_next_page: bool
