/**
 * A query string (no leading `?`) that keeps list params legible.
 * `URLSearchParams#toString` escapes `,`, `:` and `=` although a query may
 * carry them as they are, which alone turns `f_status=pending,in_progress`
 * into `f_status=pending%2Cin_progress`. Every router adapter writes through
 * this so the address bar shows what the filter encoders produce.
 */
export const toReadableQuery = (params: URLSearchParams): string =>
	[...params]
		.map(
			([key, value]) =>
				`${encodeURIComponent(key)}=${encodeURIComponent(value)
					.replace(/%2C/g, ',')
					.replace(/%3A/g, ':')
					.replace(/%3D/g, '=')
					.replace(/%20/g, '+')}`
		)
		.join('&')
