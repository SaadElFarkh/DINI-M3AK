<?php
/**
 * Server-side validation. Returns 422 with per-field messages.
 */
final class Validator
{
    public static function validate(array $data, array $rules): array
    {
        $errors = [];
        $clean = [];

        foreach ($rules as $field => $ruleString) {
            $value = $data[$field] ?? null;
            $ruleList = explode('|', $ruleString);
            $nullable = in_array('nullable', $ruleList, true);
            $required = in_array('required', $ruleList, true);

            $isEmpty = $value === null || (is_string($value) && trim($value) === '') || (is_array($value) && count($value) === 0);
            if ($isEmpty) {
                if ($required) {
                    $errors[$field] = 'Ce champ est obligatoire.';
                } elseif (!$nullable) {
                    // leave missing optional fields out; controllers apply defaults
                }
                continue;
            }

            // Numeric fields must compare against the bound, even when the
            // value arrives as a string (forms, multipart, JSON strings).
            $numericField = in_array('numeric', $ruleList, true)
                || in_array('int', $ruleList, true)
                || in_array('integer', $ruleList, true);

            $isValid = true;
            foreach ($ruleList as $rule) {
                if (in_array($rule, ['required', 'nullable'], true)) {
                    continue;
                }
                [$name, $param] = array_pad(explode(':', $rule, 2), 2, null);

                switch ($name) {
                    case 'string':
                        if (!is_string($value)) { $errors[$field] = 'Format invalide.'; $isValid = false; }
                        break;
                    case 'email':
                        if (!filter_var($value, FILTER_VALIDATE_EMAIL)) { $errors[$field] = 'Adresse e-mail invalide.'; $isValid = false; }
                        break;
                    case 'min':
                        if ($numericField) {
                            if ((float) $value < (float) $param) { $errors[$field] = "La valeur minimale est $param."; $isValid = false; }
                        } elseif (mb_strlen((string) $value) < (int) $param) {
                            $errors[$field] = "Minimum $param caractères."; $isValid = false;
                        }
                        break;
                    case 'max':
                        if ($numericField) {
                            if ((float) $value > (float) $param) { $errors[$field] = "La valeur maximale est $param."; $isValid = false; }
                        } elseif (mb_strlen((string) $value) > (int) $param) {
                            $errors[$field] = "Maximum $param caractères."; $isValid = false;
                        }
                        break;
                    case 'int':
                    case 'integer':
                        if (filter_var($value, FILTER_VALIDATE_INT) === false) { $errors[$field] = 'Nombre entier attendu.'; $isValid = false; }
                        break;
                    case 'numeric':
                        if (!is_numeric($value)) { $errors[$field] = 'Valeur numérique attendue.'; $isValid = false; }
                        break;
                    case 'in':
                        $allowed = explode(',', (string) $param);
                        if (!in_array((string) $value, $allowed, true)) { $errors[$field] = 'Valeur non autorisée.'; $isValid = false; }
                        break;
                    case 'date':
                        $d = DateTime::createFromFormat('Y-m-d', (string) $value);
                        if (!$d || $d->format('Y-m-d') !== (string) $value) { $errors[$field] = 'Date invalide (AAAA-MM-JJ).'; $isValid = false; }
                        break;
                    case 'time':
                        if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', (string) $value)) { $errors[$field] = 'Heure invalide (HH:MM).'; $isValid = false; }
                        break;
                    case 'after_or_equal':
                        $ref = $param === 'today' ? date('Y-m-d') : (string) $param;
                        if (strtotime((string) $value) === false || strtotime((string) $value) < strtotime($ref)) {
                            $errors[$field] = 'La date doit être aujourd\'hui ou ultérieure.'; $isValid = false;
                        }
                        break;
                    case 'phone':
                        if (!preg_match('/^[0-9+\s().-]{6,25}$/', (string) $value)) { $errors[$field] = 'Numéro de téléphone invalide.'; $isValid = false; }
                        break;
                    case 'boolean':
                        if (!in_array($value, [true, false, 1, 0, '1', '0'], true)) { $errors[$field] = 'Valeur booléenne attendue.'; $isValid = false; }
                        break;
                    case 'confirmed':
                        if (($data[$field . '_confirmation'] ?? null) !== $value) { $errors[$field] = 'La confirmation ne correspond pas.'; $isValid = false; }
                        break;
                    case 'regex':
                        if (!preg_match($param, (string) $value)) { $errors[$field] = 'Format invalide.'; $isValid = false; }
                        break;
                }
                if (!$isValid) {
                    break;
                }
            }
            if ($isValid) {
                $clean[$field] = $value;
            }
        }

        if ($errors) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', $errors);
        }
        return $clean;
    }

    public static function password(string $password): void
    {
        if (mb_strlen($password) < 8) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'password' => 'Le mot de passe doit contenir au moins 8 caractères.',
            ]);
        }
    }
}
