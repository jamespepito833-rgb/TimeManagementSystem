export async function resolve(specifier, context, next) {
	if (specifier === '$env/dynamic/private') {
		return {
			url: new URL('./env-stub.mjs', import.meta.url).href,
			shortCircuit: true
		};
	}
	return next(specifier, context);
}
