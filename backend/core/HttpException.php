<?php
/**
 * HTTP exception carrying status, machine code and optional field errors.
 */
class HttpException extends Exception
{
    public int $status;
    public string $errorCode;
    public ?array $fields;

    public function __construct(int $status, string $errorCode, string $message, ?array $fields = null)
    {
        parent::__construct($message);
        $this->status = $status;
        $this->errorCode = $errorCode;
        $this->fields = $fields;
    }
}
