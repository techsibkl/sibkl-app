export const HOME_ADDRESS_KEYS = [
	"full_home_address",
	"town",
	"city",
	"state",
	"postcode",
] as const;

const HOME_ADDRESS_KEY_SET = new Set<string>(HOME_ADDRESS_KEYS);

export function isHomeAddressFieldKey(key: string): boolean {
	return HOME_ADDRESS_KEY_SET.has(key);
}
