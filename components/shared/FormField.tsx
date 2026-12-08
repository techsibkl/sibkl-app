import { inputPadding, inputPaddingComfort } from "@/constants/const_styles";
import React, { ReactElement } from "react";
import { Controller } from "react-hook-form";
import {
	KeyboardTypeOptions,
	NativeSyntheticEvent,
	Text,
	TextInput,
	TextInputSubmitEditingEventData,
	View,
} from "react-native";

type Props = {
	name: string;
	label: string;
	control: any;
	rules?: any;
	errors?: any;
	placeholder?: string;
	icon?: ReactElement;
	rightIcon?: any;
	initial?: string;
	disabled?: boolean;
	keyboardType?: KeyboardTypeOptions;
	onBlur?: Function;
	onChangeText?: Function;
	onSubmitEditing?:
		| ((e: NativeSyntheticEvent<TextInputSubmitEditingEventData>) => void)
		| undefined;
	secureTextEntry?: boolean;
	style?: "comfort" | "compact";
	ref?: React.RefObject<TextInput | null>;
};

export const FormField = ({
	name,
	label,
	control,
	rules = {},
	errors = {},
	placeholder,
	icon,
	rightIcon,
	initial,
	disabled = false,
	keyboardType,
	onBlur: onBlurCallback,
	onChangeText: onChangeTextCallback,
	onSubmitEditing: onSubmitEditingCallBack,
	secureTextEntry = false,
	style = "compact",
	ref,
}: Props) => (
	<View>
		<Text className="text-sm font-medium text-text pl-1 mb-2">
			{label} {disabled ? "(not editable)" : ""}
		</Text>
		<View>
			<Controller
				control={control}
				name={name}
				rules={rules}
				render={({ field: { onChange, onBlur, value } }) => (
					<View className="flex-row items-center bg-white border border-border rounded-[15px] px-3">
						{icon && <View className="mr-3">{icon}</View>}
						<TextInput
							ref={ref}
							style={
								style === "comfort"
									? inputPaddingComfort
									: inputPadding
							}
							className={`font-regular flex-1 ${disabled ? `text-gray-400` : `text-text`}`}
							placeholder={placeholder}
							placeholderTextColor="#9ca3af"
							onBlur={() => {
								onBlur();
								onBlurCallback?.(value);
							}}
							onChangeText={(text) => {
								onChange(text);
								onChangeTextCallback?.(text);
							}}
							// For controlled components, value should never be undefined or null (string)
							value={
								value !== undefined && value !== null
									? String(value)
									: ""
							}
							readOnly={disabled}
							keyboardType={keyboardType}
							secureTextEntry={secureTextEntry}
							onSubmitEditing={onSubmitEditingCallBack}
						/>
						{rightIcon && <View>{rightIcon}</View>}
					</View>
				)}
			/>
			{errors[name] && (
				<Text className="text-primary-500 text-sm pl-1 mt-1">
					{errors[name]?.message}
				</Text>
			)}
		</View>
	</View>
);
