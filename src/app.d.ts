// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { ObjectId } from 'mongodb';

declare global {
	namespace App {
		interface Locals {
			user?: {
				id: ObjectId;
				email: string;
				username: string;
				timezone: string;
			};
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
