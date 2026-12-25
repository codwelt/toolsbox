<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\ToolFeedbackMail;
use App\Support\ToolCatalog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class ColorFeedbackController extends Controller
{
    public function send(Request $request)
    {
        $data = $request->validate([
            'message' => 'required|string|max:5000',
            'email' => 'nullable|email|max:255',
            'path' => 'nullable|string|max:200',
        ]);

        $tool = ToolCatalog::findByPath($data['path'] ?? '/');
        $toolName = $tool['h1'] ?? 'ToolsBox';
        $toolUrl = $tool['canonical'] ?? url('/');

        $recipient = config('mail.support', config('mail.from.address'));
        if (!$recipient) {
            return response()->json(['message' => 'No hay un correo de soporte configurado.'], 500);
        }

        try {
            Mail::to($recipient)->send(new ToolFeedbackMail(
                $data['message'],
                $data['email'] ?? null,
                $toolName,
                $toolUrl,
                $request->header('User-Agent'),
                $request->ip()
            ));
        } catch (\Throwable $exception) {
            report($exception);

            return response()->json([
                'message' => 'No pudimos enviar tu mensaje. Intenta nuevamente más tarde.',
            ], 500);
        }

        return response()->json(['message' => 'Tu mensaje fue enviado correctamente.']);
    }
}
