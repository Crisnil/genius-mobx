import {action, makeAutoObservable, observable, runInAction} from "mobx";
import {ViewController} from "data/types/structure";
import {injectable, inject} from "inversify";
import type {ILocalizationStore} from "data/stores/localization/localization.store";
import {Bindings} from "bindings";
import {RequestState, ModalType, SortOrder} from "data/enums";
import type {
	ILeaderboardsStore,
	ILeaderboardItem,
} from "data/stores/leaderboards/leaderboards.store";
import type {IModalsStore} from "data/stores/modals/modals.store";
import {fromErrorToMessage} from "data/utils";
import {AxiosError} from "axios";
import type {IApiResponse} from "data/types/http";
import type {IRound, IRoundsStore} from "data/stores/rounds/rounds.store";

interface IProps {
	leagueId: number;
}

export interface ILeagueTableController extends ViewController<IProps> {
	readonly i18n: ILocalizationStore;
	get isLoading(): boolean;
	get isLoadingMore(): boolean;
	get rankingsList(): ILeaderboardItem[];
	get nextPage(): boolean;
	get userItem(): ILeaderboardItem | null;
	get rounds(): IRound[];
	get selectedWeekId(): number;
	get currentSortBy(): string;
	get currentOrder(): SortOrder;

	loadMoreUsers: () => Promise<void>;
	onChangeWeekId: (weekId: number) => void;
	onSortByStat: (stat: string) => void;
}

@injectable()
export class LeagueTableController implements ILeagueTableController {
	@observable private _page = 1;
	@observable private _limit = 50;
	@observable private _requestState = RequestState.IDLE;
	@observable private _requestStateLoadMore = RequestState.IDLE;
	@observable private _selectedWeekId: number = 0;
	@observable private _leagueId: number = 0;
	@observable _currentSortBy: string = "overall_points";
	@observable _currentOrder = SortOrder.ASC;

	constructor(
		@inject(Bindings.LocalizationStore) readonly i18n: ILocalizationStore,
		@inject(Bindings.LeaderboardsStore) readonly _leaderboardsStore: ILeaderboardsStore,
		@inject(Bindings.ModalsStore) readonly _modalsStore: IModalsStore,
		@inject(Bindings.RoundsStore) private _roundsStore: IRoundsStore
	) {
		makeAutoObservable(this);
	}

	get isLoading(): boolean {
		return this._requestState === RequestState.PENDING;
	}

	get isLoadingMore(): boolean {
		return this._requestStateLoadMore === RequestState.PENDING;
	}

	get rankingsList(): ILeaderboardItem[] {
		return this._leaderboardsStore.leaderboard.rankings;
	}

	get nextPage(): boolean {
		return this._leaderboardsStore.leaderboard.nextPage;
	}

	get userItem(): ILeaderboardItem | null {
		return this._leaderboardsStore.leaderboard.user;
	}

	get rounds(): IRound[] {
		return this._roundsStore.list;
	}

	get selectedWeekId(): number {
		return this._selectedWeekId;
	}

	get currentSortBy(): string {
		return this._currentSortBy;
	}

	get currentOrder(): SortOrder {
		return this._currentOrder;
	}

	init({leagueId}: IProps) {
		this._leagueId = leagueId;
		void this._fetchLeaderboard();
		void this._roundsStore.fetchRounds();
	}

	private _fetchLeaderboard = async () => {
		this._page = 1;
		try {
			runInAction(() => {
				this._requestState = RequestState.PENDING;
			});

			await this.requestLeaderboard();

			runInAction(() => {
				this._requestState = RequestState.SUCCESS;
			});
		} catch (e) {
			runInAction(() => {
				this._requestState = RequestState.ERROR;
			});
			this._modalsStore.showModal(ModalType.ERROR, {
				message: fromErrorToMessage(e as AxiosError<IApiResponse>),
			});
		}
	};

	@action loadMoreUsers = async () => {
		this._page = this._page + 1;
		try {
			runInAction(() => {
				this._requestStateLoadMore = RequestState.PENDING;
			});

			await this.requestLeaderboardMore();

			runInAction(() => {
				this._requestStateLoadMore = RequestState.SUCCESS;
			});
		} catch (e) {
			runInAction(() => {
				this._requestStateLoadMore = RequestState.ERROR;
			});
			this._modalsStore.showModal(ModalType.ERROR, {
				message: fromErrorToMessage(e as AxiosError<IApiResponse>),
			});
		}
	};

	private async requestLeaderboard() {
		if (this.selectedWeekId) {
			await this._leaderboardsStore.fetchLeagueLeaderboard({
				leagueId: this._leagueId || 0,
				page: this._page,
				limit: this._limit,
				gameWeek: this.selectedWeekId,
				order: this._currentSortBy,
				dir: this._currentOrder.toUpperCase(),
			});
			return;
		}
		await this._leaderboardsStore.fetchLeagueLeaderboard({
			leagueId: this._leagueId || 0,
			page: this._page,
			limit: this._limit,
			order: this._currentSortBy,
			dir: this._currentOrder.toUpperCase(),
		});
	}

	private async requestLeaderboardMore() {
		if (this.selectedWeekId) {
			await this._leaderboardsStore.fetchLeagueLeaderboard({
				leagueId: this._leagueId,
				page: this._page,
				limit: this._limit,
				gameWeek: this.selectedWeekId,
				order: this._currentSortBy,
				dir: this._currentOrder.toUpperCase(),
			});
			return;
		}

		await this._leaderboardsStore.fetchLeagueLeaderboard({
			leagueId: this._leagueId,
			page: this._page,
			limit: this._limit,
			order: this._currentSortBy,
			dir: this._currentOrder.toUpperCase(),
		});
	}

	@action onChangeWeekId = (weekId: number) => {
		this._selectedWeekId = weekId;
		void this._fetchLeaderboard();
	};

	@action onSortByStat = (stat: string) => {
		this._currentSortBy = stat;
		this._currentOrder = this._currentOrder === SortOrder.ASC ? SortOrder.DESC : SortOrder.ASC;
		void this.requestLeaderboard();
	};
}
