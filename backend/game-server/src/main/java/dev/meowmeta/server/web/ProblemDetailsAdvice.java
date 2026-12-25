package dev.meowmeta.server.web;
import java.net.URI;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
/** RFC 9457 {@code application/problem+json} with the contract {@code code} for every rejected request. */
@RestControllerAdvice
class ProblemDetailsAdvice extends ResponseEntityExceptionHandler {
    private static final String CODE = "code";
    private static final URI ABOUT_BLANK = URI.create("about:blank");
    @ExceptionHandler(ApiProblem.class)
    ResponseEntity<ProblemDetail> apiProblem(ApiProblem problem) {
        ProblemDetail body = ProblemDetail.forStatusAndDetail(problem.code().status(), problem.getMessage());
        withContractFields(body, problem.code());
        return ResponseEntity.status(problem.code().status()).body(body);
    }
    @Override
    protected ResponseEntity<Object> createResponseEntity(
            Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
        if (body instanceof ProblemDetail problem && statusCode.is4xxClientError()) {
            withContractFields(problem, ErrorCode.ofFrameworkRejection(statusCode));
        }
        return super.createResponseEntity(body, headers, statusCode, request);
    }
    /** {@code Problem} in the contract requires {@code type}; RFC 9457 section 4.2.1 names {@code about:blank} as its default. */
    private static void withContractFields(ProblemDetail problem, ErrorCode code) {
        if (problem.getType() == null) {
            problem.setType(ABOUT_BLANK);
        }
        problem.setProperty(CODE, code.name());
    }
}
