import axios from 'axios';

export function useLikes() {
    async function toggleLike(item, type = 'topics') {
        if (!item?._id) return;
        try {

            const { data } = await axios.post(`/${type}/${item._id}/like`);
            item.likedByMe = !!data.liked;  //like/dislike
            item.likesCount = data.likesCount ?? 0; //aktualizuje liczbe lajk
        } catch (err) {
            console.error("Like toggle failed", err);

            throw err;
        }
    }

    return { toggleLike };
}
