<?php

namespace App\Exceptions;

/** La URL no es pública (red interna, puerto o esquema no permitido). */
class BlockedUrlException extends \InvalidArgumentException {}
