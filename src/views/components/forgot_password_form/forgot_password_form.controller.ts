import {ViewController} from "data/types/structure";
import {inject, injectable} from "inversify";
import type {IUserStore, IForgotPasswordPayload} from "data/stores/user/user.store";
import React from "react";
import {Bindings} from "bindings";
import {action, makeAutoObservable, observable} from "mobx";
import {ModalType, RequestState} from "data/enums";
import type {AxiosError} from "axios";
import type {IApiResponse} from "data/types/http";
import {fromErrorToMessage} from "data/utils";
import type {ILocalizationStore} from "data/stores/localization/localization.store";
import type {IModalsStore} from "data/stores/modals/modals.store";

interface IForgotPasswordForm extends HTMLFormElement {
	email: HTMLInputElement;
}

export interface IForgotPasswordFormController extends ViewController {
	readonly i18n: ILocalizationStore;
	handleFormSubmit: (event: React.SyntheticEvent<IForgotPasswordForm>) => void;
	forgotPassword: (params: IForgotPasswordPayload) => void;
	handleFormOnChange: () => void;
	goToRegistration: () => void;

	get error(): string | undefined;
	get isSuccess(): boolean | undefined;
	get isFormDisabled(): boolean;
}

@injectable()
export class ForgotPasswordFormController implements IForgotPasswordFormController {
	@observable _requestState: RequestState = RequestState.IDLE;
	@observable _error?: string = undefined;

	constructor(
		@inject(Bindings.LocalizationStore) readonly i18n: ILocalizationStore,
		@inject(Bindings.UserStore) private _userStore: IUserStore,
		@inject(Bindings.ModalsStore) private _modalsStore: IModalsStore
	) {
		makeAutoObservable(this);
	}

	get error() {
		return this._error;
	}

	get isSuccess() {
		return this._requestState === RequestState.SUCCESS;
	}

	get isFormDisabled() {
		return this._requestState === RequestState.PENDING;
	}

	@action handleFormOnChange = () => {
		this._error = undefined;
		this._requestState = RequestState.IDLE;
	};

	@action private onError = (error: AxiosError<IApiResponse>) => {
		this._requestState = RequestState.ERROR;
		this._error = fromErrorToMessage(error);
	};

	@action private onSuccess = () => {
		this._requestState = RequestState.SUCCESS;

		this._modalsStore.showModal(ModalType.SUCCESS, {
			title: this.i18n.t("league.leave.confirm", "Email Sent"),
			message: this.i18n.t(
				"league.leave.confirm",
				"A link has been sent to your email address to reset your password. If it was not received please contact us or try with a different email address."
			),
		});
	};

	@action forgotPassword(payload: IForgotPasswordPayload) {
		this._requestState = RequestState.PENDING;

		void this._userStore.forgotPassword(payload).then(this.onSuccess).catch(this.onError);
	}

	@action handleFormSubmit = (event: React.SyntheticEvent<IForgotPasswordForm>) => {
		event.preventDefault();
		const {email} = event.currentTarget;

		if (!email.checkValidity()) {
			this._error = "Please provide a valid email address";
			return;
		}

		this.forgotPassword({email: email.value});
	};

	goToRegistration = () => this._modalsStore.showModal(ModalType.REGISTRATION);
}
