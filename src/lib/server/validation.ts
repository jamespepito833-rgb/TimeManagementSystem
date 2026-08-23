import { ObjectId } from 'mongodb';
import { ValidationError } from '$lib/server/errors';

export function requireString(value: unknown, field: string, min = 1, max = 10_000): string {
	if (typeof value !== 'string') throw new ValidationError(`${field} is required`);
	const trimmed = value.trim();
	if (trimmed.length < min || trimmed.length > max) {
		throw new ValidationError(`${field} must be ${min}-${max} characters`);
	}
	return trimmed;
}

export function optionalString(value: unknown, field: string, max = 10_000): string | undefined {
	if (value === undefined) return undefined;
	return requireString(value, field, 1, max);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireEmail(value: unknown): string {
	const email = requireString(value, 'email', 3, 254).toLowerCase();
	if (!EMAIL_RE.test(email)) throw new ValidationError('email is not a valid address');
	return email;
}

export function requirePassword(value: unknown): string {
	if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
		throw new ValidationError('password must be 8-128 characters');
	}
	return value;
}

export function requireObjectId(value: unknown, field: string): ObjectId {
	if (typeof value !== 'string' || !ObjectId.isValid(value)) {
		throw new ValidationError(`${field} must be a valid id`);
	}
	return new ObjectId(value);
}

export function optionalObjectId(
	value: unknown,
	field: string
): ObjectId | null | undefined {
	if (value === undefined) return undefined;
	if (value === null || value === '') return null;
	return requireObjectId(value, field);
}

/** Accepts ISO strings or epoch millis. */
export function optionalDate(value: unknown, field: string): Date | null | undefined {
	if (value === undefined) return undefined;
	if (value === null) return null;
	const date = value instanceof Date ? value : new Date(String(value));
	if (Number.isNaN(date.getTime())) throw new ValidationError(`${field} must be a valid date`);
	return date;
}

export function requireDate(value: unknown, field: string): Date {
	const date = optionalDate(value, field);
	if (!date) throw new ValidationError(`${field} is required`);
	return date;
}

export function requireEnum<T extends readonly string[]>(
	value: unknown,
	allowed: T,
	field: string
): T[number] {
	if (typeof value !== 'string' || !allowed.includes(value)) {
		throw new ValidationError(`${field} must be one of: ${allowed.join(', ')}`);
	}
	return value as T[number];
}

export function optionalEnum<T extends readonly string[]>(
	value: unknown,
	allowed: T,
	field: string
): T[number] | undefined {
	if (value === undefined) return undefined;
	return requireEnum(value, allowed, field);
}
