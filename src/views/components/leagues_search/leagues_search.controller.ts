import {action, makeAutoObservable, observable} from "mobx";
import {inject, injectable} from "inversify";
import {Bindings} from "bindings";
import type {ILocalizationStore} from "data/stores/localization/localization.store";
import type {AxiosError} from "axios";
import type {IApiResponse} from "data/types/http";
import {fromErrorToMessage} from "data/utils";
import type {IModalsStore} from "data/stores/modals/modals.store";
import {ModalType, RequestState} from "data/enums";
import type {ILeaguesStore} from "data/stores/leagues/leagues.store";
import {isEqual} from "lodash-es";
import {ViewController} from "data/types/structure";
import type {ChangeEvent} from "react";

export interface ILeaguesSearchController extends ViewController {
	readonly i18n: ILocalizationStore;
	get isLoading(): boolean;
	get searchValue(): string;
	onSearchLeagueForJoinChange: (event: ChangeEvent<HTMLInputElement>) => void;
	onSearchMyLeague: (event: ChangeEvent<HTMLInputElement>) => void;
}

const DELAY_MS = 500;

@injectable()
export class LeaguesSearchController implements ILeaguesSearchController {
	@observable searchTimer: ReturnType<typeof setTimeout> | undefined;
	@observable private _searchValue: string = "";
	@observable _requestState = RequestState.IDLE;

	get isLoading() {
		return isEqual(this._requestState, RequestState.PENDING);
	}

	get searchValue() {
		return this._searchValue;
	}

	constructor(
		@inject(Bindings.LocalizationStore) readonly i18n: ILocalizationStore,
		@inject(Bindings.LeaguesStore) private _leaguesStore: ILeaguesStore,
		@inject(Bindings.ModalsStore) private _modalsStore: IModalsStore
	) {
		makeAutoObservable(this);
	}

	@action private onError = (error: AxiosError<IApiResponse>) => {
		this._requestState = RequestState.ERROR;
		this._modalsStore.showModal(ModalType.ERROR, {
			message: fromErrorToMessage(error),
		});
	};

	@action public onSearchLeagueForJoinChange = (
		event: React.ChangeEvent<HTMLInputElement>
	): void => {
		const {name, value} = event.currentTarget;
		const MIN_SEARCH_LENGTH = 3;

		if (!name) return;

		this._searchValue = value;

		if (value.length < MIN_SEARCH_LENGTH) return;

		clearTimeout(this.searchTimer);
		this.searchTimer = setTimeout(() => {
			this._leaguesStore
				.fetchLeaguesForJoin({
					search: this._searchValue,
				})
				.catch(this.onError);
		}, DELAY_MS);
	};

	@action public onSearchMyLeague = (event: React.ChangeEvent<HTMLInputElement>): void => {
		const {name, value} = event.currentTarget;

		if (!name) {
			return;
		}
		if (value === "") {
			this._leaguesStore.clearLeaguesForJoin();
			this._searchValue = "";
			return;
		}
		this._searchValue = value;

		clearTimeout(this.searchTimer);
		this.searchTimer = setTimeout(() => {
			this._leaguesStore
				.fetchMyLeagues({
					search: this._searchValue,
				})
				.catch(this.onError);
		}, DELAY_MS);
	};
}
