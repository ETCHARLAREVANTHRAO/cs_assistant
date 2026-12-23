"""Single mount to keep the versioned API independent of legacy route aliases."""
from collections import OrderedDict
from hashlib import sha256
from threading import Lock
from time import monotonic
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from sqlalchemy.exc import IntegrityError
from uuid import uuid4

from . import catalog, learning, library, experiments, tutor, coding, projects


_windows = OrderedDict()
_gate = Lock()


def throttle(request):
    # Per-process protection. Do not trust client-supplied forwarding headers.
    address=request.client.host if request.client else "unknown"
    heavy=request.url.path.endswith(("/execute","/messages","/submissions"))
    bucket=(address,heavy)
    with _gate:
        minute=int(monotonic()//60)
        window,count=_windows.get(bucket,(minute,0))
        count=count+1 if minute==window else 1
        _windows[bucket]=(minute,count)
        _windows.move_to_end(bucket)
        if len(_windows)>10000:
            _windows.popitem(last=False)
        if count>(90 if heavy else 1200):
            raise HTTPException(429,"Too many requests",headers={"Retry-After":"60"})


class HubRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def dispatch(request: Request):
            request_id = uuid4().hex
            try:
                throttle(request)
                size=request.headers.get("content-length","0")
                if not size.isdecimal() or len(size)>10 or int(size)>5_000_000:
                    raise HTTPException(413,"Request too large")
                response = await handler(request)
            except IntegrityError:
                raise HTTPException(409, "Conflicting update", headers={"X-Request-ID": request_id})
            except HTTPException as error:
                error.headers={**(error.headers or {}),"X-Request-ID":request_id}
                raise
            except RequestValidationError as error:
                # Omit raw input, including code and personal notes.
                response=JSONResponse({"detail":[{"loc":e["loc"],"msg":e["msg"],"type":e["type"]}
                                                 for e in error.errors()]}, status_code=422)
            public=(request.method=="GET" and response.status_code==200 and
                    request.url.path.split("/knowledge-hub/",1)[-1].split("/",1)[0] in
                    {"domains","subjects","modules","topics","concepts","overview","graph","roadmaps","labs","visualizers"})
            if public:
                etag='"'+sha256(response.body).hexdigest()+'"'
                if request.headers.get("if-none-match")==etag:
                    response=Response(status_code=304)
                response.headers["ETag"]=etag
                response.headers["Cache-Control"]="public, no-cache"
            else:
                response.headers["Cache-Control"] = "private, no-store"
            response.headers["X-Request-ID"] = request_id
            return response
        return dispatch


class HubRouter(APIRouter):
    def add_api_route(self, path, endpoint, **kwargs):
        kwargs["route_class_override"] = HubRoute
        super().add_api_route(path, endpoint, **kwargs)


router = HubRouter(prefix="/api/v1/knowledge-hub")
for section in (catalog, learning, library, experiments, tutor, coding, projects):
    router.include_router(section.router)
